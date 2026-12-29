import { adminDb, FieldValue, Timestamp } from './firebaseAdminDb.ts';
import type { BillingCycle, PaymentMethod, PaymentPlanId } from './paymentService.ts';

const FALLBACK_PLAN_QUOTAS: Record<PaymentPlanId, { ai: number; doc: number }> = {
  personal: { ai: 150, doc: 120 },
  pro: { ai: 600, doc: 500 },
  business: { ai: 2500, doc: 5000 },
};

function sanitizeDocId(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

/**
 * Records an authoritative pending payment transaction in Firestore using txRef as deterministic document ID.
 */
export async function recordPendingPayment(params: {
  ownerId: string;
  userEmail: string;
  txRef: string;
  provider: string;
  method: PaymentMethod;
  planId: PaymentPlanId;
  billingCycle: BillingCycle;
  amountFcfa: number;
  phone: string;
}): Promise<{ paymentId: string }> {
  const paymentId = sanitizeDocId(params.txRef);
  const ref = adminDb.collection('payments').doc(paymentId);

  await ref.set(
    {
      ownerId: params.ownerId,
      userEmail: params.userEmail.slice(0, 200),
      txRef: params.txRef.slice(0, 120),
      provider: params.provider.slice(0, 60) || 'flutterwave',
      method: params.method,
      planId: params.planId,
      billingCycle: params.billingCycle,
      amountFcfa: Math.max(0, Math.round(params.amountFcfa)),
      currency: 'XAF',
      status: 'pending',
      phone: params.phone.trim().slice(0, 40),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: false },
  );

  return { paymentId };
}

/**
 * Loads the canonical plan price from Firestore plans/{planId} if configured by admin,
 * falling back cleanly to null so paymentService uses its built-in canonical price.
 */
export async function getDynamicPlanPriceFcfa(
  planId: PaymentPlanId,
  billingCycle: BillingCycle,
): Promise<number | undefined> {
  const snap = await adminDb.collection('plans').doc(planId).get();
  if (!snap.exists) return undefined;
  const data = snap.data() as { priceMonthlyFcfa?: unknown; priceAnnualFcfa?: unknown } | undefined;
  const raw = billingCycle === 'annual' ? data?.priceAnnualFcfa : data?.priceMonthlyFcfa;
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) {
    return raw;
  }
  return undefined;
}

export interface ProcessPaymentResult {
  outcome: 'activated' | 'already_processed' | 'failed' | 'pending' | 'invalid_user' | 'invalid_plan';
  persisted: boolean;
  activated: boolean;
  alreadyProcessed: boolean;
  status: 'succeeded' | 'failed' | 'pending';
  paymentId: string;
  txRef: string;
  expiresAt?: string;
  reason?: string;
}

/**
 * Atomically persists a Flutterwave-verified payment state and activates the user's plan at most once.
 *
 * Idempotency guarantees:
 * 1. Deterministic payment doc lookup (payments/{txRef} + fallback query for legacy random-ID client docs).
 * 2. Server-only lock document paymentIdempotency/flw_{transactionId} (blocked from all client access by default-deny rules).
 * 3. Checks existing payment status === 'succeeded' inside the same Firestore transaction before touching user/subscription.
 * 4. Deterministic subscription doc subscriptions/{txRef} so retries can never create duplicate subscriptions or double-extend duration.
 */
export async function processVerifiedPayment(params: {
  provider: 'flutterwave';
  normalizedStatus: 'succeeded' | 'failed' | 'pending';
  txRef: string;
  transactionId?: string;
  amountFcfa: number;
  currency: string;
  planId?: PaymentPlanId;
  billingCycle?: BillingCycle;
  userId?: string;
  userEmail?: string;
  method?: PaymentMethod;
  source: 'webhook' | 'verify_endpoint';
}): Promise<ProcessPaymentResult> {
  const cleanTxRef = params.txRef.trim();
  const defaultPaymentId = sanitizeDocId(cleanTxRef || `flw_${params.transactionId || 'unknown'}`);
  const safeTxId =
    params.transactionId && /^[a-zA-Z0-9_-]+$/.test(params.transactionId)
      ? params.transactionId
      : undefined;

  // Locate any legacy client-created payment doc with a random ID matching this txRef
  let fallbackDocId: string | undefined;
  const directSnap = await adminDb.collection('payments').doc(defaultPaymentId).get();
  if (!directSnap.exists && cleanTxRef) {
    const q = await adminDb
      .collection('payments')
      .where('txRef', '==', cleanTxRef)
      .limit(1)
      .get();
    if (!q.empty) {
      fallbackDocId = q.docs[0].id;
    }
  }

  const paymentId = fallbackDocId || defaultPaymentId;
  const paymentRef = adminDb.collection('payments').doc(paymentId);
  const lockRef = safeTxId
    ? adminDb.collection('paymentIdempotency').doc(`flw_${safeTxId}`)
    : null;

  return adminDb.runTransaction(async (tx) => {
    const paymentSnap = await tx.get(paymentRef);
    const lockSnap = lockRef ? await tx.get(lockRef) : null;

    const existingPayment = paymentSnap.exists
      ? (paymentSnap.data() as {
          ownerId?: string;
          userEmail?: string;
          planId?: PaymentPlanId;
          billingCycle?: BillingCycle;
          method?: PaymentMethod;
          amountFcfa?: number;
          phone?: string;
          status?: string;
          createdAt?: Timestamp;
        })
      : undefined;

    // --- Idempotency check: already succeeded or lock already recorded ---
    if (lockSnap?.exists || existingPayment?.status === 'succeeded') {
      const existingSubSnap = await tx.get(adminDb.collection('subscriptions').doc(sanitizeDocId(cleanTxRef || paymentId)));
      const existingExpires = existingSubSnap.exists
        ? (existingSubSnap.data() as { expiresAt?: Timestamp })?.expiresAt
        : undefined;
      return {
        outcome: 'already_processed',
        persisted: true,
        activated: true,
        alreadyProcessed: true,
        status: 'succeeded',
        paymentId,
        txRef: cleanTxRef,
        ...(existingExpires ? { expiresAt: existingExpires.toDate().toISOString() } : {}),
      };
    }

    const ownerId = (existingPayment?.ownerId || params.userId || '').trim();
    const userEmail = (existingPayment?.userEmail || params.userEmail || '').trim().slice(0, 200);
    const planId = existingPayment?.planId || params.planId;
    const billingCycle = existingPayment?.billingCycle || params.billingCycle || 'monthly';
    const method: PaymentMethod = existingPayment?.method || params.method || 'card';
    const amountFcfa = Math.max(0, Math.round(existingPayment?.amountFcfa || params.amountFcfa || 0));
    const phone = (existingPayment?.phone || '').slice(0, 40);

    // --- Handle non-succeeded states cleanly (failed / pending) ---
    if (params.normalizedStatus === 'failed' || params.normalizedStatus === 'pending') {
      const targetStatus = params.normalizedStatus;
      if (paymentSnap.exists) {
        tx.update(paymentRef, {
          status: targetStatus,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else if (ownerId && planId) {
        tx.set(paymentRef, {
          ownerId,
          userEmail: userEmail || `${ownerId}@documind.local`,
          txRef: cleanTxRef.slice(0, 120),
          provider: params.provider,
          method,
          planId,
          billingCycle,
          amountFcfa,
          currency: 'XAF',
          status: targetStatus,
          phone,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      if (targetStatus === 'failed' && ownerId) {
        const auditRef = adminDb.collection('auditLogs').doc();
        tx.set(auditRef, {
          actorId: ownerId,
          actorEmail: userEmail,
          action: 'payment_failed_verified',
          targetType: 'payment',
          targetId: paymentId,
          details: `Paiement échoué vérifié (${params.source}) — ${cleanTxRef}${safeTxId ? ` (flw:${safeTxId})` : ''}`.slice(0, 400),
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      return {
        outcome: targetStatus,
        persisted: Boolean(paymentSnap.exists || (ownerId && planId)),
        activated: false,
        alreadyProcessed: false,
        status: targetStatus,
        paymentId,
        txRef: cleanTxRef,
      };
    }

    // --- Verified SUCCESS path: activate plan atomically ---
    if (!ownerId) {
      return {
        outcome: 'invalid_user',
        persisted: false,
        activated: false,
        alreadyProcessed: false,
        status: 'pending',
        paymentId,
        txRef: cleanTxRef,
        reason: 'Identifiant utilisateur Firebase introuvable pour cette transaction.',
      };
    }
    if (!planId || !(planId in FALLBACK_PLAN_QUOTAS)) {
      return {
        outcome: 'invalid_plan',
        persisted: false,
        activated: false,
        alreadyProcessed: false,
        status: 'pending',
        paymentId,
        txRef: cleanTxRef,
        reason: 'Forfait associé à la transaction invalide ou manquant.',
      };
    }

    const userRef = adminDb.collection('users').doc(ownerId);
    const planRef = adminDb.collection('plans').doc(planId);
    const subId = sanitizeDocId(cleanTxRef || paymentId);
    const subRef = adminDb.collection('subscriptions').doc(subId);

    const [userSnap, planSnap] = await Promise.all([tx.get(userRef), tx.get(planRef)]);
    if (!userSnap.exists) {
      return {
        outcome: 'invalid_user',
        persisted: false,
        activated: false,
        alreadyProcessed: false,
        status: 'pending',
        paymentId,
        txRef: cleanTxRef,
        reason: 'Le profil utilisateur Firebase cible n’existe pas.',
      };
    }

    const userData = userSnap.data() as {
      plan?: string;
      planExpiresAt?: Timestamp;
      email?: string;
    };
    const planData = planSnap.exists
      ? (planSnap.data() as { aiQuotaLimit?: unknown; docQuotaLimit?: unknown })
      : undefined;

    const fallbackQuotas = FALLBACK_PLAN_QUOTAS[planId];
    const aiQuotaLimit =
      typeof planData?.aiQuotaLimit === 'number' && Number.isInteger(planData.aiQuotaLimit) && planData.aiQuotaLimit >= 0
        ? planData.aiQuotaLimit
        : fallbackQuotas.ai;
    const docQuotaLimit =
      typeof planData?.docQuotaLimit === 'number' && Number.isInteger(planData.docQuotaLimit) && planData.docQuotaLimit >= 0
        ? planData.docQuotaLimit
        : fallbackQuotas.doc;

    const nowMs = Date.now();
    const existingExpiresMs = userData.planExpiresAt?.toMillis?.() ?? 0;
    const isSamePlanActive = userData.plan === planId && existingExpiresMs > nowMs;
    const daysValid = billingCycle === 'annual' ? 365 : 30;
    const baseMs = isSamePlanActive ? existingExpiresMs : nowMs;
    const newExpiresAt = Timestamp.fromMillis(baseMs + daysValid * 86_400_000);

    // 1. Update or create payment document as succeeded (exact firestore.rules schema)
    if (paymentSnap.exists) {
      tx.update(paymentRef, {
        status: 'succeeded',
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      tx.set(paymentRef, {
        ownerId,
        userEmail: (userEmail || userData.email || `${ownerId}@documind.local`).slice(0, 200),
        txRef: cleanTxRef.slice(0, 120),
        provider: params.provider,
        method,
        planId,
        billingCycle,
        amountFcfa,
        currency: 'XAF',
        status: 'succeeded',
        phone,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    // 2. Write server-only idempotency lock (clients denied by default-deny rule)
    if (lockRef) {
      tx.set(lockRef, {
        txRef: cleanTxRef,
        paymentId,
        ownerId,
        planId,
        billingCycle,
        amountFcfa,
        currency: 'XAF',
        provider: params.provider,
        source: params.source,
        processedAt: FieldValue.serverTimestamp(),
      });
    }

    // 3. Activate plan & quotas on Firebase user profile
    tx.update(userRef, {
      plan: planId,
      aiQuotaLimit,
      docQuotaLimit,
      aiUsedThisMonth: 0,
      planExpiresAt: newExpiresAt,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // 4. Record deterministic subscription document
    tx.set(subRef, {
      ownerId,
      planId,
      status: 'active',
      billingCycle,
      autoRenew: false,
      startedAt: Timestamp.fromMillis(nowMs),
      expiresAt: newExpiresAt,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // 5. Audit log
    const auditRef = adminDb.collection('auditLogs').doc();
    tx.set(auditRef, {
      actorId: ownerId,
      actorEmail: (userEmail || userData.email || '').slice(0, 200),
      action: 'payment_verified_auto_activated',
      targetType: 'payment',
      targetId: paymentId,
      details: `${planId} (${billingCycle}) — ${amountFcfa} XAF — ${cleanTxRef}${safeTxId ? ` (flw:${safeTxId})` : ''} via ${params.source}`.slice(0, 400),
      createdAt: FieldValue.serverTimestamp(),
    });

    return {
      outcome: 'activated',
      persisted: true,
      activated: true,
      alreadyProcessed: false,
      status: 'succeeded',
      paymentId,
      txRef: cleanTxRef,
      expiresAt: newExpiresAt.toDate().toISOString(),
    };
  });
}
