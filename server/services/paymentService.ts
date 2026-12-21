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

export function createTransactionReference(userId: string, planId: PaymentPlanId): string {
  const shortUid = userId.slice(0, 6).toUpperCase();
  const nonce = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `DM-${planId.toUpperCase()}-${shortUid}-${nonce}`;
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
}): Promise<InitiatePaymentResult> {
  const gateway = getPaymentGatewayStatus();
  const amountFcfa = CANONICAL_PRICES_FCFA[params.planId][params.billingCycle];
  const txRef = createTransactionReference(params.userId, params.planId);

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

  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');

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
        notify_url: `${appUrl}/api/payments/webhook`,
        return_url: `${appUrl}/#/profile`,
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
      redirect_url: `${appUrl}/#/profile`,
      payment_options: params.method === 'card' ? 'card' : 'mobilemoneyfranco',
      customer: { email: params.userEmail, phonenumber: params.phone || undefined },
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
