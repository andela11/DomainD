import { auth } from './firebase.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Veuillez vous connecter pour utiliser les fonctions IA.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function postAiJson<TResponse>(endpoint: string, body: unknown): Promise<TResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & TResponse;
  if (!res.ok) {
    throw new Error(data.error || `Erreur serveur (${res.status}). Veuillez réessayer.`);
  }
  return data;
}

export interface ExtractedFileResponse {
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  extractedText: string;
  base64Pdf?: string;
  mimeType: string;
  sizeBytes: number;
}

export async function uploadAndExtractFile(file: File): Promise<ExtractedFileResponse> {
  const authHeaders = await getAuthHeaders();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/files/extract', {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & ExtractedFileResponse;
  if (!res.ok) {
    throw new Error(data.error || 'Impossible de traiter le fichier importé.');
  }
  return data;
}

export interface ServerExportOptions {
  title: string;
  html: string;
  margin?: 'normal' | 'narrow' | 'wide';
  fontFamily?: 'sans' | 'serif';
  includeHeader?: boolean;
  includePageNumbers?: boolean;
}

export async function downloadServerExport(
  format: 'pdf' | 'docx',
  options: ServerExportOptions,
): Promise<{ blob: Blob; filename: string }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/export/${format}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(options),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Impossible d’exporter le fichier en ${format.toUpperCase()}.`);
  }

  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `document-documind.${format}`;
  const blob = await res.blob();
  return { blob, filename };
}

export interface PaymentConfigResponse {
  configured: boolean;
  provider: 'cinetpay' | 'flutterwave' | 'none';
  methods: Array<'mtn_momo' | 'orange_money' | 'card'>;
  message: string;
}

export async function fetchPaymentConfig(): Promise<PaymentConfigResponse> {
  const res = await fetch('/api/payments/config');
  if (!res.ok) {
    throw new Error('Impossible de vérifier le statut des paiements.');
  }
  return (await res.json()) as PaymentConfigResponse;
}

export interface InitiatePaymentResponse {
  configured: boolean;
  status: 'pending' | 'unconfigured';
  txRef: string;
  provider: string;
  amountFcfa: number;
  currency: 'XAF';
  paymentUrl?: string;
  message: string;
}

export async function initiatePayment(payload: {
  planId: 'personal' | 'pro' | 'business';
  billingCycle: 'monthly' | 'annual';
  method: 'mtn_momo' | 'orange_money' | 'card';
  phone: string;
}): Promise<InitiatePaymentResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/payments/initiate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & InitiatePaymentResponse;
  if (!res.ok) {
    throw new Error(data.error || 'Impossible d’initialiser le paiement.');
  }
  return data;
}

export interface AiStatusResponse {
  provider: string;
  model: string;
  keyConfigured: boolean;
  status: 'ready' | 'missing_key';
  endpoints: string[];
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/ai/status', { headers: authHeaders });
  if (!res.ok) {
    throw new Error('Impossible de récupérer le statut du fournisseur IA.');
  }
  return (await res.json()) as AiStatusResponse;
}
