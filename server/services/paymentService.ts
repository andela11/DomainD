import crypto from 'crypto';

export type PaymentPlanId = 'personal' | 'pro' | 'business';
export type BillingCycle = 'monthly' | 'annual';
export type PaymentMethod = 'mtn_momo' | 'orange_money' | 'card';

/**
 * Canonical server-side pricing (FCFA). Never trust client-supplied prices.
 */
export const CANONICAL_PRICES_FCFA: Record<PaymentPlanId, { monthly: number; annual: number }> = {
  personal: { monthly: 2500, annual: 25000 },
  pro: { monthly: 5000, annual: 50000 },
  business: { monthly: 12500, annual: 125000 },
};

export interface PaymentGatewayStatus {
  configured: boolean;
  provider: 'cinetpay' | 'flutterwave' | 'none';
  methods: PaymentMethod[];
  message: string;
}

export function getPaymentGatewayStatus(): PaymentGatewayStatus {
  const provider = (process.env.PAYMENT_PROVIDER || '').toLowerCase();

  if (
    provider === 'cinetpay' &&
    process.env.CINETPAY_API_KEY &&
    process.env.CINETPAY_SITE_ID &&
    process.env.CINETPAY_SECRET_KEY
  ) {
    return {
      configured: true,
      provider: 'cinetpay',
      methods: ['mtn_momo', 'orange_money', 'card'],
      message: 'Passerelle CinetPay active (MTN MoMo, Orange Money et cartes).',
    };
  }

  if (
    provider === 'flutterwave' &&
    process.env.FLUTTERWAVE_SECRET_KEY &&
    process.env.FLUTTERWAVE_WEBHOOK_HASH
  ) {
    return {
      configured: true,
      provider: 'flutterwave',
      methods: ['mtn_momo', 'orange_money', 'card'],
      message: 'Passerelle Flutterwave active (MTN MoMo, Orange Money et cartes).',
    };
  }

  return {
    configured: false,
    provider: 'none',
    methods: ['mtn_momo', 'orange_money', 'card'],
    message:
      'La passerelle de paiement en ligne (MTN MoMo / Orange Money / Carte) est en attente de configuration marchand. Aucun débit réel n’est effectué et aucun paiement fictif n’est validé.',
  };
}

export function createTransactionReference(
  userId: string,
  planId: PaymentPlanId,
  billingCycle: BillingCycle = 'monthly',
): string {
  const shortUid = userId.slice(0, 6).toUpperCase();
  const cycleTag = billingCycle === 'annual' ? 'A' : 'M';
  const nonce = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `DM-${planId.toUpperCase()}-${cycleTag}-${shortUid}-${nonce}`;
}

export function parseTransactionReference(txRef: string): {
  planId?: PaymentPlanId;
  billingCycle?: BillingCycle;
  shortUid?: string;
} {
  const normalized = txRef.trim().toUpperCase();
  const modern = normalized.match(/^DM-(PERSONAL|PRO|BUSINESS)-(M|A)-([A-Z0-9]{6})-[A-F0-9]{12}$/);
  if (modern) {
    return {
      planId: modern[1].toLowerCase() as PaymentPlanId,
      billingCycle: modern[2] === 'A' ? 'annual' : 'monthly',
      shortUid: modern[3],
    };
  }
  const legacy = normalized.match(/^DM-(PERSONAL|PRO|BUSINESS)-([A-Z0-9]{6})-[A-F0-9]{12}$/);
  if (legacy) {
    return {
      planId: legacy[1].toLowerCase() as PaymentPlanId,
      shortUid: legacy[2],
    };
  }
  return {};
}

export interface InitiatePaymentResult {
  configured: boolean;
  status: 'pending' | 'unconfigured';
  txRef: string;
  provider: string;
  amountFcfa: number;
  currency: 'XAF';
  paymentUrl?: string;
  message: string;
}

export async function initiateCameroonPayment(params: {
  userId: string;
  userEmail: string;
  planId: PaymentPlanId;
  billingCycle: BillingCycle;
  method: PaymentMethod;
  phone: string;
  overrideAmountFcfa?: number;
}): Promise<InitiatePaymentResult> {
  const gateway = getPaymentGatewayStatus();
  const amountFcfa =
    params.overrideAmountFcfa && Number.isInteger(params.overrideAmountFcfa) && params.overrideAmountFcfa > 0
      ? params.overrideAmountFcfa
      : CANONICAL_PRICES_FCFA[params.planId][params.billingCycle];
  const txRef = createTransactionReference(params.userId, params.planId, params.billingCycle);

  if (!gateway.configured) {
    return {
      configured: false,
      status: 'unconfigured',
      txRef,
      provider: 'unconfigured',
      amountFcfa,
      currency: 'XAF',
      message: gateway.message,
    };
  }

  const frontendUrl = (process.env.FRONTEND_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const backendUrl = (process.env.API_PUBLIC_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');

  if (gateway.provider === 'cinetpay') {
    const resp = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: txRef,
        amount: amountFcfa,
        currency: 'XAF',
        description: `Abonnement DOCUMIND AI — ${params.planId.toUpperCase()} (${params.billingCycle})`,
        notify_url: `${backendUrl}/api/payments/webhook`,
        return_url: `${frontendUrl}/#/profile`,
        channels: params.method === 'card' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
        customer_email: params.userEmail,
        customer_phone_number: params.phone || undefined,
      }),
    });
    const data = (await resp.json()) as { code?: string; message?: string; data?: { payment_url?: string } };
    if (data.code !== '201' || !data.data?.payment_url) {
      throw new Error(data.message || 'CinetPay a refusé l’initialisation du paiement.');
    }
    return {
      configured: true,
      status: 'pending',
      txRef,
      provider: 'cinetpay',
      amountFcfa,
      currency: 'XAF',
      paymentUrl: data.data.payment_url,
      message: 'Transaction créée. Redirection vers la page de paiement sécurisée.',
    };
  }

  // Flutterwave v3 Standard checkout
  const resp = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: txRef,
      amount: amountFcfa,
      currency: 'XAF',
      redirect_url: `${frontendUrl}/#/profile`,
      payment_options: params.method === 'card' ? 'card' : 'mobilemoneyfranco',
      customer: { email: params.userEmail, phonenumber: params.phone || undefined },
      meta: {
        userId: params.userId,
        userEmail: params.userEmail,
        planId: params.planId,
        billingCycle: params.billingCycle,
        method: params.method,
      },
      customizations: {
        title: 'DOCUMIND AI',
        description: `Abonnement ${params.planId.toUpperCase()} (${params.billingCycle})`,
      },
    }),
  });
  const data = (await resp.json()) as { status?: string; message?: string; data?: { link?: string } };
  if (data.status !== 'success' || !data.data?.link) {
    throw new Error(data.message || 'Flutterwave a refusé l’initialisation du paiement.');
  }
  return {
    configured: true,
    status: 'pending',
    txRef,
    provider: 'flutterwave',
    amountFcfa,
    currency: 'XAF',
    paymentUrl: data.data.link,
    message: 'Transaction créée. Redirection vers la page de paiement sécurisée.',
  };
}

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookSignature(params: {
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
}): { valid: boolean; provider: string; reason?: string } {
  const gateway = getPaymentGatewayStatus();
  if (!gateway.configured) {
    return { valid: false, provider: 'none', reason: 'Passerelle de paiement non configurée.' };
  }

  if (gateway.provider === 'flutterwave') {
    const signature = String(params.headers['verif-hash'] || '');
    const expected = process.env.FLUTTERWAVE_WEBHOOK_HASH || '';
    if (!signature || !expected || !timingSafeCompare(signature, expected)) {
      return { valid: false, provider: 'flutterwave', reason: 'Signature webhook invalide.' };
    }
    return { valid: true, provider: 'flutterwave' };
  }

  // CinetPay HMAC verification
  const xToken = String(params.headers['x-token'] || '');
  const secret = process.env.CINETPAY_SECRET_KEY || '';
  if (!xToken || !secret) {
    return { valid: false, provider: 'cinetpay', reason: 'En-tête x-token CinetPay manquant.' };
  }
  const computed = crypto.createHmac('sha256', secret).update(params.rawBody).digest('hex');
  if (!timingSafeCompare(xToken, computed)) {
    return { valid: false, provider: 'cinetpay', reason: 'Signature HMAC CinetPay invalide.' };
  }
  return { valid: true, provider: 'cinetpay' };
}

export interface FlutterwaveTransactionCheck {
  verified: boolean;
  transientError?: boolean;
  provider: 'flutterwave';
  normalizedStatus: 'succeeded' | 'failed' | 'pending';
  rawStatus: string;
  transactionId?: string;
  txRef: string;
  amount: number;
  expectedAmountFcfa?: number;
  currency: string;
  planId?: PaymentPlanId;
  billingCycle?: BillingCycle;
  method?: PaymentMethod;
  userId?: string;
  customerEmail?: string;
  reason?: string;
}

interface FlutterwaveVerifyApiPayload {
  status?: string;
  message?: string;
  data?: {
    id?: number | string;
    tx_ref?: string;
    status?: string;
    amount?: number | string;
    currency?: string;
    customer?: { email?: string };
    meta?: {
      userId?: string;
      userEmail?: string;
      planId?: string;
      billingCycle?: string;
      method?: string;
    };
  };
}

function isValidPlanId(val: unknown): val is PaymentPlanId {
  return val === 'personal' || val === 'pro' || val === 'business';
}

function isValidBillingCycle(val: unknown): val is BillingCycle {
  return val === 'monthly' || val === 'annual';
}

/**
 * Verifies a Flutterwave v3 transaction directly against Flutterwave's servers.
 * Never trusts webhook or client query parameters alone.
 */
export async function verifyFlutterwaveTransaction(params: {
  transactionId?: string | number;
  txRef?: string;
  expectedUserId?: string;
  expectedUserEmail?: string;
  expectedPlanId?: PaymentPlanId;
  expectedBillingCycle?: BillingCycle;
  overrideExpectedAmountFcfa?: number;
}): Promise<FlutterwaveTransactionCheck> {
  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY || '';
  const txRefFallback = (params.txRef || '').trim();

  if (!secretKey) {
    return {
      verified: false,
      transientError: false,
      provider: 'flutterwave',
      normalizedStatus: 'pending',
      rawStatus: 'unconfigured',
      txRef: txRefFallback,
      amount: 0,
      currency: '',
      reason: 'FLUTTERWAVE_SECRET_KEY manquante côté serveur.',
    };
  }

  const rawId = params.transactionId !== undefined ? String(params.transactionId).trim() : '';
  const safeId = /^\d+$/.test(rawId) ? rawId : '';
  if (!safeId && !txRefFallback) {
    return {
      verified: false,
      provider: 'flutterwave',
      normalizedStatus: 'failed',
      rawStatus: 'missing_identifier',
      txRef: '',
      amount: 0,
      currency: '',
      reason: 'Identifiant de transaction ou tx_ref manquant.',
    };
  }

  const url = safeId
    ? `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(safeId)}/verify`
    : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRefFallback)}`;

  let resp: Response;
  try {
    resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(12_000),
    });
  } catch (err) {
    return {
      verified: false,
      transientError: true,
      provider: 'flutterwave',
      normalizedStatus: 'pending',
      rawStatus: 'network_error',
      transactionId: safeId || undefined,
      txRef: txRefFallback,
      amount: 0,
      currency: '',
      reason: err instanceof Error ? `Erreur réseau Flutterwave : ${err.message}` : 'Erreur réseau Flutterwave.',
    };
  }

  if (resp.status >= 500 || resp.status === 429) {
    return {
      verified: false,
      transientError: true,
      provider: 'flutterwave',
      normalizedStatus: 'pending',
      rawStatus: `http_${resp.status}`,
      transactionId: safeId || undefined,
      txRef: txRefFallback,
      amount: 0,
      currency: '',
      reason: `API Flutterwave temporairement indisponible (HTTP ${resp.status}).`,
    };
  }

  const payload = (await resp.json().catch(() => null)) as FlutterwaveVerifyApiPayload | null;
  if (!resp.ok || !payload || payload.status !== 'success' || !payload.data) {
    return {
      verified: false,
      provider: 'flutterwave',
      normalizedStatus: 'failed',
      rawStatus: payload?.status || `http_${resp.status}`,
      transactionId: safeId || undefined,
      txRef: txRefFallback,
      amount: 0,
      currency: '',
      reason: payload?.message || 'Transaction introuvable ou refusée par Flutterwave.',
    };
  }

  const data = payload.data;
  const returnedId = data.id !== undefined ? String(data.id) : safeId || undefined;
  const returnedTxRef = String(data.tx_ref || '').trim();
  const rawStatus = String(data.status || '').trim().toLowerCase();
  const amount = Number(data.amount ?? 0);
  const currency = String(data.currency || '').trim().toUpperCase();
  const customerEmail = String(data.customer?.email || '').trim().toLowerCase();
  const metaUserId = typeof data.meta?.userId === 'string' ? data.meta.userId.trim() : undefined;

  const parsedRef = parseTransactionReference(returnedTxRef || txRefFallback);
  const planId = isValidPlanId(data.meta?.planId) ? data.meta!.planId : parsedRef.planId;
  const billingCycle = isValidBillingCycle(data.meta?.billingCycle)
    ? data.meta!.billingCycle
    : parsedRef.billingCycle;
  const method: PaymentMethod | undefined =
    data.meta?.method === 'mtn_momo' ||
    data.meta?.method === 'orange_money' ||
    data.meta?.method === 'card'
      ? data.meta.method
      : undefined;

  // Identity & reference checks
  if (safeId && returnedId && returnedId !== safeId) {
    return {
      verified: false,
      provider: 'flutterwave',
      normalizedStatus: 'failed',
      rawStatus,
      transactionId: returnedId,
      txRef: returnedTxRef,
      amount,
      currency,
      reason: 'Identifiant de transaction Flutterwave incohérent.',
    };
  }

  if (txRefFallback && returnedTxRef && returnedTxRef !== txRefFallback) {
    return {
      verified: false,
      provider: 'flutterwave',
      normalizedStatus: 'failed',
      rawStatus,
      transactionId: returnedId,
      txRef: returnedTxRef,
      amount,
      currency,
      reason: 'Référence tx_ref incohérente avec Flutterwave.',
    };
  }

  if (params.expectedUserId) {
    const uidMatchesMeta = Boolean(metaUserId && metaUserId === params.expectedUserId);
    const uidMatchesRef = Boolean(
      parsedRef.shortUid && parsedRef.shortUid === params.expectedUserId.slice(0, 6).toUpperCase(),
    );
    const emailMatches = Boolean(
      params.expectedUserEmail &&
        customerEmail &&
        customerEmail === params.expectedUserEmail.trim().toLowerCase(),
    );
    if (!uidMatchesMeta && !(uidMatchesRef && emailMatches)) {
      return {
        verified: false,
        provider: 'flutterwave',
        normalizedStatus: 'failed',
        rawStatus,
        transactionId: returnedId,
        txRef: returnedTxRef,
        amount,
        currency,
        reason: 'Cette transaction ne correspond pas à votre compte utilisateur.',
      };
    }
  }

  if (params.expectedPlanId && planId && planId !== params.expectedPlanId) {
    return {
      verified: false,
      provider: 'flutterwave',
      normalizedStatus: 'failed',
      rawStatus,
      transactionId: returnedId,
      txRef: returnedTxRef,
      amount,
      currency,
      planId,
      billingCycle,
      reason: 'Forfait retourné incohérent avec la demande.',
    };
  }

  if (params.expectedBillingCycle && billingCycle && billingCycle !== params.expectedBillingCycle) {
    return {
      verified: false,
      provider: 'flutterwave',
      normalizedStatus: 'failed',
      rawStatus,
      transactionId: returnedId,
      txRef: returnedTxRef,
      amount,
      currency,
      planId,
      billingCycle,
      reason: 'Cycle de facturation incohérent avec la demande.',
    };
  }

  const normalizedStatus: 'succeeded' | 'failed' | 'pending' =
    rawStatus === 'successful'
      ? 'succeeded'
      : rawStatus === 'failed' || rawStatus === 'cancelled'
        ? 'failed'
        : 'pending';

  const expectedAmountFcfa =
    params.overrideExpectedAmountFcfa &&
    Number.isInteger(params.overrideExpectedAmountFcfa) &&
    params.overrideExpectedAmountFcfa > 0
      ? params.overrideExpectedAmountFcfa
      : planId && billingCycle
        ? CANONICAL_PRICES_FCFA[planId][billingCycle]
        : undefined;

  if (normalizedStatus === 'succeeded') {
    if (currency !== 'XAF') {
      return {
        verified: false,
        provider: 'flutterwave',
        normalizedStatus: 'failed',
        rawStatus,
        transactionId: returnedId,
        txRef: returnedTxRef,
        amount,
        expectedAmountFcfa,
        currency,
        planId,
        billingCycle,
        method,
        userId: metaUserId,
        customerEmail,
        reason: `Devise invalide (${currency || 'absente'}) : XAF requis.`,
      };
    }
    if (!Number.isFinite(amount) || expectedAmountFcfa === undefined || amount < expectedAmountFcfa) {
      return {
        verified: false,
        provider: 'flutterwave',
        normalizedStatus: 'failed',
        rawStatus,
        transactionId: returnedId,
        txRef: returnedTxRef,
        amount,
        expectedAmountFcfa,
        currency,
        planId,
        billingCycle,
        method,
        userId: metaUserId,
        customerEmail,
        reason:
          expectedAmountFcfa === undefined
            ? 'Impossible de déterminer le montant attendu pour cette transaction.'
            : `Montant insuffisant (${amount} XAF reçus, ${expectedAmountFcfa} XAF attendus).`,
      };
    }
  }

  return {
    verified: true,
    provider: 'flutterwave',
    normalizedStatus,
    rawStatus,
    transactionId: returnedId,
    txRef: returnedTxRef,
    amount,
    expectedAmountFcfa,
    currency,
    planId,
    billingCycle,
    method,
    userId: metaUserId,
    customerEmail,
  };
}
