import { parseFileInBrowser } from './clientFileParser.ts';
import { auth } from './firebase.ts';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '')
  // Sans schéma, fetch traiterait le domaine comme un chemin relatif du frontend.
  .replace(/^(?=[^/])(?!https?:\/\/)/i, 'https://');

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

function apiUrl(endpoint: string): string {
  if (/^https?:\/\//i.test(endpoint)) return endpoint;
  return API_BASE_URL ? `${API_BASE_URL}${endpoint}` : endpoint;
}

function isJsonContentType(res: Response): boolean {
  return (res.headers.get('content-type') || '').toLowerCase().includes('application/json');
}

function missingBackendMessage(): string {
  return 'Le serveur backend DOCUMIND AI n’est pas encore connecté à cet hébergement (Cloudflare héberge uniquement l’interface). Déployez le serveur Node.js puis configurez la variable VITE_API_BASE_URL.';
}

async function getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Veuillez vous connecter pour utiliser les fonctions IA et l’import de fichiers.');
  }
  const token = await user.getIdToken(forceRefresh);
  return {
    Authorization: `Bearer ${token}`,
  };
}

function formatHttpErrorMessage(status: number, serverError?: string): string {
  if (serverError) return serverError;
  if (status === 401) return 'Session expirée ou non autorisée. Veuillez vous reconnecter.';
  if (status === 404 || status === 405) return missingBackendMessage();
  if (status === 413) return 'Le fichier est trop volumineux pour être envoyé (limite recommandée : 8 Mo).';
  if (status === 429) return 'Trop de requêtes en peu de temps. Patientez quelques instants.';
  if (status === 502 || status === 503 || status === 504) {
    return 'Le serveur est momentanément indisponible. Réessayez dans quelques secondes.';
  }
  return `Erreur serveur (${status}). Veuillez réessayer.`;
}

export async function postAiJson<TResponse>(endpoint: string, body: unknown): Promise<TResponse> {
  const send = async (forceRefresh: boolean) => {
    const authHeaders = await getAuthHeaders(forceRefresh);
    return fetch(apiUrl(endpoint), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(body),
    });
  };

  let res = await send(false);
  if (res.status === 401 && auth.currentUser) {
    res = await send(true);
  }

  if (!isJsonContentType(res)) {
    throw new Error(
      res.ok || res.status === 404 || res.status === 405
        ? missingBackendMessage()
        : formatHttpErrorMessage(res.status),
    );
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & TResponse;
  if (!res.ok) {
    throw new Error(formatHttpErrorMessage(res.status, data.error));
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

function inferFileType(rawType: unknown, fileName: string): 'pdf' | 'docx' | 'txt' {
  if (rawType === 'pdf' || rawType === 'docx' || rawType === 'txt') return rawType;
  const lower = (typeof rawType === 'string' ? rawType : '').toLowerCase();
  if (lower === 'pdf' || lower === 'docx' || lower === 'txt') return lower;
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (ext === 'pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  return 'txt';
}

export async function uploadAndExtractFile(file: File): Promise<ExtractedFileResponse> {
  if (!file || file.size === 0) {
    throw new Error('Le fichier sélectionné est vide.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Le fichier dépasse la limite maximale de 10 Mo.');
  }

  const send = async (forceRefresh: boolean) => {
    const authHeaders = await getAuthHeaders(forceRefresh);
    const formData = new FormData();
    formData.append('file', file);
    return fetch(apiUrl('/api/files/extract'), {
      method: 'POST',
      headers: authHeaders,
      body: formData,
    });
  };

  let res: Response | null = null;
  try {
    res = await send(false);
    if (res.status === 401 && auth.currentUser) {
      res = await send(true);
    }
  } catch (err) {
    // If user is not authenticated, propagate the auth error explicitly
    if (!auth.currentUser) {
      throw err;
    }
    // Static hosting (e.g., Cloudflare Pages) or unreachable backend: extract locally in browser
    return parseFileInBrowser(file);
  }

  // Cloudflare Pages / static SPA returns HTML 200 or 404/405 for /api/* routes when no backend is wired
  if (res && (!isJsonContentType(res) || res.status === 404 || res.status === 405)) {
    return parseFileInBrowser(file);
  }

  const raw = (await res.json().catch(() => null)) as
    | ({ error?: string; type?: string; text?: string; base64?: string } & Partial<ExtractedFileResponse>)
    | null;
  if (!res.ok) {
    throw new Error(formatHttpErrorMessage(res.status, raw?.error));
  }
  if (!raw || typeof raw !== 'object') {
    return parseFileInBrowser(file);
  }

  const fileName = typeof raw.fileName === 'string' && raw.fileName.trim() ? raw.fileName : file.name;
  const fileType = inferFileType(raw.fileType ?? raw.type, fileName);
  const extractedText =
    typeof raw.extractedText === 'string'
      ? raw.extractedText
      : typeof raw.text === 'string'
        ? raw.text
        : '';
  const base64Pdf =
    typeof raw.base64Pdf === 'string'
      ? raw.base64Pdf
      : typeof raw.base64 === 'string'
        ? raw.base64
        : undefined;

  if (!extractedText && !base64Pdf) {
    return parseFileInBrowser(file);
  }

  return {
    fileName,
    fileType,
    extractedText,
    ...(base64Pdf ? { base64Pdf } : {}),
    mimeType: typeof raw.mimeType === 'string' && raw.mimeType ? raw.mimeType : file.type || 'application/octet-stream',
    sizeBytes: typeof raw.sizeBytes === 'number' && Number.isFinite(raw.sizeBytes) ? raw.sizeBytes : file.size,
  };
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
  const res = await fetch(apiUrl(`/api/export/${format}`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(options),
  });

  if (!res.ok) {
    if (!isJsonContentType(res)) {
      throw new Error(formatHttpErrorMessage(res.status));
    }
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Impossible d’exporter le fichier en ${format.toUpperCase()}.`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    throw new Error(missingBackendMessage());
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
  const res = await fetch(apiUrl('/api/payments/config'));
  if (!res.ok || !isJsonContentType(res)) {
    throw new Error(missingBackendMessage());
  }
  return (await res.json()) as PaymentConfigResponse;
}

export interface InitiatePaymentResponse {
  configured: boolean;
  persisted?: boolean;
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
  const res = await fetch(apiUrl('/api/payments/initiate'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!isJsonContentType(res)) {
    throw new Error(missingBackendMessage());
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & InitiatePaymentResponse;
  if (!res.ok) {
    throw new Error(data.error || 'Impossible d’initialiser le paiement.');
  }
  return data;
}

export interface VerifyPaymentResponse {
  verified: boolean;
  persisted: boolean;
  activated: boolean;
  alreadyProcessed?: boolean;
  provider?: string;
  status?: 'succeeded' | 'failed' | 'pending';
  rawStatus?: string;
  txRef?: string;
  transactionId?: string;
  amountFcfa?: number;
  currency?: string;
  planId?: 'personal' | 'pro' | 'business';
  billingCycle?: 'monthly' | 'annual';
  expiresAt?: string;
  reason?: string;
  note?: string;
}

export async function verifyPayment(payload: {
  txRef?: string;
  transactionId?: string;
}): Promise<VerifyPaymentResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(apiUrl('/api/payments/verify'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!isJsonContentType(res)) {
    throw new Error(missingBackendMessage());
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & VerifyPaymentResponse;
  if (!res.ok) {
    throw new Error(data.error || 'Impossible de vérifier la transaction auprès du serveur.');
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
  const res = await fetch(apiUrl('/api/ai/status'), { headers: authHeaders });
  if (!res.ok || !isJsonContentType(res)) {
    throw new Error('Impossible de récupérer le statut du fournisseur IA.');
  }
  return (await res.json()) as AiStatusResponse;
}
