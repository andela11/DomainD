import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import { getAIProvider } from './server/ai/geminiProvider.ts';
import type { MultimodalInputPart } from './server/ai/provider.ts';
import {
  getAcademicSystemInstruction,
  getAssistantSystemInstruction,
  getCoverLetterSystemInstruction,
  getCvSystemInstruction,
  getEditorActionSystemInstruction,
} from './server/ai/prompts.ts';
import { requireFirebaseAuth, type AuthenticatedRequest } from './server/middleware/auth.ts';
import { createRateLimiter, securityHeaders } from './server/middleware/rateLimit.ts';
import {
  generateDocxBuffer,
  generatePdfBuffer,
  slugifyExportName,
} from './server/services/exportService.ts';
import { parseUploadedFile } from './server/services/fileParser.ts';
import {
  getPaymentGatewayStatus,
  initiateCameroonPayment,
  parseTransactionReference,
  verifyFlutterwaveTransaction,
  verifyWebhookSignature,
} from './server/services/paymentService.ts';
import { isFirestorePermissionDenied } from './server/services/firebaseAdminDb.ts';
import {
  getDynamicPlanPriceFcfa,
  processVerifiedPayment,
  recordPendingPayment,
} from './server/services/subscriptionService.ts';

interface RawBodyRequest extends Request {
  rawBody?: string;
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(securityHeaders);

const allowedOrigins = new Set(
  [
    process.env.APP_URL || '',
    process.env.FRONTEND_URL || '',
    ...(process.env.CORS_ORIGINS || '').split(','),
  ]
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = (req.headers.origin || '').trim().replace(/\/+$/, '');
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') {
    res.status(origin && allowedOrigins.has(origin) ? 204 : 403).end();
    return;
  }
  next();
});

app.use(
  express.json({
    limit: '16mb',
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf.toString('utf8');
    },
  }),
);

const aiRateLimiter = createRateLimiter({
  name: 'ai',
  windowMs: 60_000,
  maxRequests: 30,
  message: 'Limite de requêtes IA atteinte (30/min). Veuillez patienter quelques secondes.',
});

const exportRateLimiter = createRateLimiter({
  name: 'export',
  windowMs: 60_000,
  maxRequests: 20,
  message: 'Trop d’exports demandés en une minute. Veuillez patienter.',
});

const paymentRateLimiter = createRateLimiter({
  name: 'payment',
  windowMs: 60_000,
  maxRequests: 15,
  message: 'Trop de tentatives de paiement. Veuillez patienter une minute.',
});

// Separate bucket with higher allowance so legitimate Flutterwave webhook bursts & retries
// are never blocked by user checkout attempts sharing the same IP.
const webhookRateLimiter = createRateLimiter({
  name: 'payment_webhook',
  windowMs: 60_000,
  maxRequests: 120,
  message: 'Limite temporaire de notifications webhook atteinte. Veuillez réessayer.',
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function sanitizeAiHtml(html: string): string {
  return html
    .replace(/```html\s*/gi, '')
    .replace(/```\s*/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/href\s*=\s*"javascript:[^"]*"/gi, 'href="#"')
    .replace(/href\s*=\s*'javascript:[^']*'/gi, "href='#'")
    .trim();
}

function handleApiError(res: Response, err: unknown, fallbackMessage: string): void {
  const message = err instanceof Error ? err.message : fallbackMessage;
  const explicitStatus =
    err instanceof Error && 'statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : err instanceof Error && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : undefined;
  console.error('DOCUMIND API error:', message);
  const lower = message.toLowerCase();
  const isMissingKey = lower.includes('clé api') || lower.includes('api_key') || lower.includes('api key');
  const isOverloaded =
    explicitStatus === 503 ||
    explicitStatus === 504 ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('timeout') ||
    lower.includes('temporarily');
  const status = isMissingKey
    ? 503
    : isOverloaded
      ? 503
      : explicitStatus ??
        (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')
          ? 429
          : lower.includes('format non pris en charge') ||
              lower.includes('vide') ||
              lower.includes('invalide') ||
              lower.includes('aucun texte lisible') ||
              lower.includes('pdf valide') ||
              lower.includes('impossible de lire ce fichier')
            ? 400
            : lower.includes('unavailable') || lower.includes('econnreset') || lower.includes('fetch failed')
              ? 502
              : 500);
  const friendlyMessage = isMissingKey
    ? 'Le fournisseur IA n’est pas encore configuré côté serveur. Vérifiez la variable d’environnement requise.'
    : isOverloaded
      ? 'Le moteur IA est momentanément très sollicité. Veuillez réessayer dans quelques secondes.'
      : status === 429
        ? 'Le quota du fournisseur IA est temporairement atteint. Veuillez réessayer dans un instant.'
        : status === 502
          ? 'Le service IA est momentanément indisponible. Veuillez réessayer.'
          : message || fallbackMessage;
  res.status(status).json({ error: friendlyMessage });
}

// Health endpoint (non-sensitive readiness metadata only)
app.get('/api/health', (_req: Request, res: Response) => {
  const payment = getPaymentGatewayStatus();
  res.json({
    ok: true,
    service: 'documind-api',
    mode: process.env.SERVE_STATIC === 'false' ? 'api-only' : 'hybrid',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    paymentConfigured: payment.configured,
    paymentProvider: payment.provider,
    corsConfigured: allowedOrigins.size > 0,
  });
});

// Centralized AI provider status (non-secret metadata only)
app.get('/api/ai/status', requireFirebaseAuth, (_req: AuthenticatedRequest, res: Response) => {
  const provider = getAIProvider();
  res.json({
    provider: provider.name,
    model: process.env.AI_MODEL || 'gemini-helium',
    keyConfigured: Boolean(process.env.GEMINI_API_KEY),
    status: process.env.GEMINI_API_KEY ? 'ready' : 'missing_key',
    endpoints: [
      '/api/ai/cv',
      '/api/ai/cover-letter',
      '/api/ai/academic',
      '/api/ai/assistant',
      '/api/ai/editor-action',
    ],
  });
});

// --- Server-Side Export Endpoints (PDF & DOCX) ---
const exportSchema = z.object({
  title: z.string().min(1).max(200),
  html: z.string().max(400000).default(''),
  margin: z.enum(['normal', 'narrow', 'wide']).optional().default('normal'),
  fontFamily: z.enum(['sans', 'serif']).optional().default('sans'),
  includeHeader: z.boolean().optional().default(true),
  includePageNumbers: z.boolean().optional().default(true),
});

app.post(
  '/api/export/pdf',
  requireFirebaseAuth,
  exportRateLimiter,
  (req: AuthenticatedRequest, res: Response) => {
    const parsed = exportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Paramètres d’export PDF invalides.' });
      return;
    }
    try {
      const buffer = generatePdfBuffer(parsed.data);
      const filename = `${slugifyExportName(parsed.data.title)}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err) {
      handleApiError(res, err, 'Impossible de générer le fichier PDF.');
    }
  },
);

app.post(
  '/api/export/docx',
  requireFirebaseAuth,
  exportRateLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = exportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Paramètres d’export DOCX invalides.' });
      return;
    }
    try {
      const buffer = await generateDocxBuffer(parsed.data);
      const filename = `${slugifyExportName(parsed.data.title)}.docx`;
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (err) {
      handleApiError(res, err, 'Impossible de générer le fichier Word (DOCX).');
    }
  },
);

// --- Cameroon Payment Endpoints (MTN MoMo, Orange Money, Card) ---
app.get('/api/payments/config', (_req: Request, res: Response) => {
  res.json(getPaymentGatewayStatus());
});

const initiatePaymentSchema = z.object({
  planId: z.enum(['personal', 'pro', 'business']),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  method: z.enum(['mtn_momo', 'orange_money', 'card']),
  phone: z.string().max(40).optional().default(''),
});

app.post(
  '/api/payments/initiate',
  requireFirebaseAuth,
  paymentRateLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = initiatePaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Paramètres de paiement invalides.' });
      return;
    }
    try {
      let overrideAmountFcfa: number | undefined;
      try {
        overrideAmountFcfa = await getDynamicPlanPriceFcfa(
          parsed.data.planId,
          parsed.data.billingCycle,
        );
      } catch (priceErr) {
        if (!isFirestorePermissionDenied(priceErr)) {
          console.warn('Dynamic plan price lookup skipped:', priceErr instanceof Error ? priceErr.message : priceErr);
        }
      }

      const result = await initiateCameroonPayment({
        userId: req.user!.uid,
        userEmail: req.user!.email || '',
        planId: parsed.data.planId,
        billingCycle: parsed.data.billingCycle,
        method: parsed.data.method,
        phone: parsed.data.phone,
        overrideAmountFcfa,
      });

      let persisted = false;
      try {
        await recordPendingPayment({
          ownerId: req.user!.uid,
          userEmail: req.user!.email || '',
          txRef: result.txRef,
          provider: result.provider,
          method: parsed.data.method,
          planId: parsed.data.planId,
          billingCycle: parsed.data.billingCycle,
          amountFcfa: result.amountFcfa,
          phone: parsed.data.phone,
        });
        persisted = true;
      } catch (dbErr) {
        console.warn(
          'DOCUMIND could not persist pending payment server-side:',
          dbErr instanceof Error ? dbErr.message : dbErr,
        );
      }

      res.json({ ...result, persisted });
    } catch (err) {
      handleApiError(res, err, 'Impossible d’initialiser la transaction de paiement.');
    }
  },
);

const verifyPaymentSchema = z.object({
  txRef: z.string().min(4).max(120).optional(),
  transactionId: z.union([z.string(), z.number()]).optional(),
});

app.post(
  '/api/payments/verify',
  requireFirebaseAuth,
  paymentRateLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success || (!parsed.data.txRef && parsed.data.transactionId === undefined)) {
      res.status(400).json({ error: 'Paramètres de vérification de paiement invalides.' });
      return;
    }

    const gateway = getPaymentGatewayStatus();
    if (!gateway.configured || gateway.provider !== 'flutterwave') {
      res.status(503).json({
        verified: false,
        persisted: false,
        activated: false,
        error: 'Vérification Flutterwave indisponible : passerelle non configurée côté serveur.',
      });
      return;
    }

    let overrideExpectedAmountFcfa: number | undefined;
    if (parsed.data.txRef) {
      const refMeta = parseTransactionReference(parsed.data.txRef);
      if (refMeta.planId && refMeta.billingCycle) {
        try {
          overrideExpectedAmountFcfa = await getDynamicPlanPriceFcfa(
            refMeta.planId,
            refMeta.billingCycle,
          );
        } catch {
          // Fall back to built-in canonical pricing
        }
      }
    }

    const check = await verifyFlutterwaveTransaction({
      transactionId: parsed.data.transactionId,
      txRef: parsed.data.txRef,
      expectedUserId: req.user!.uid,
      expectedUserEmail: req.user!.email,
      overrideExpectedAmountFcfa,
    });

    if (check.transientError) {
      res.status(502).json({
        verified: false,
        persisted: false,
        activated: false,
        status: 'pending',
        error: check.reason || 'Impossible de contacter Flutterwave pour le moment.',
      });
      return;
    }

    if (!check.verified) {
      res.json({
        verified: false,
        persisted: false,
        activated: false,
        provider: check.provider,
        status: check.normalizedStatus,
        rawStatus: check.rawStatus,
        txRef: check.txRef,
        transactionId: check.transactionId,
        amountFcfa: check.amount,
        currency: check.currency,
        reason: check.reason,
      });
      return;
    }

    try {
      const processed = await processVerifiedPayment({
        provider: 'flutterwave',
        normalizedStatus: check.normalizedStatus,
        txRef: check.txRef,
        transactionId: check.transactionId,
        amountFcfa: check.amount,
        currency: check.currency,
        planId: check.planId,
        billingCycle: check.billingCycle,
        userId: check.userId || req.user!.uid,
        userEmail: check.customerEmail || req.user!.email,
        method: check.method,
        source: 'verify_endpoint',
      });

      res.json({
        verified: true,
        persisted: processed.persisted,
        activated: processed.activated,
        alreadyProcessed: processed.alreadyProcessed,
        provider: check.provider,
        status: processed.status,
        rawStatus: check.rawStatus,
        txRef: processed.txRef,
        transactionId: check.transactionId,
        amountFcfa: check.amount,
        currency: check.currency,
        planId: check.planId,
        billingCycle: check.billingCycle,
        expiresAt: processed.expiresAt,
        reason: processed.reason,
      });
    } catch (dbErr) {
      const permissionDenied = isFirestorePermissionDenied(dbErr);
      console.error('DOCUMIND verify persistence error:', dbErr instanceof Error ? dbErr.message : dbErr);
      res.status(permissionDenied ? 503 : 500).json({
        verified: true,
        persisted: false,
        activated: false,
        provider: check.provider,
        status: check.normalizedStatus,
        txRef: check.txRef,
        transactionId: check.transactionId,
        amountFcfa: check.amount,
        currency: check.currency,
        note: permissionDenied
          ? 'Paiement vérifié auprès de Flutterwave, mais le compte serveur n’a pas encore le rôle IAM roles/datastore.user sur Firestore.'
          : 'Paiement vérifié auprès de Flutterwave, mais l’enregistrement Firestore a échoué temporairement.',
      });
    }
  },
);

app.post('/api/payments/webhook', webhookRateLimiter, async (req: RawBodyRequest, res: Response) => {
  const verification = verifyWebhookSignature({
    rawBody: req.rawBody || JSON.stringify(req.body || {}),
    headers: req.headers,
  });

  if (!verification.valid) {
    res.status(verification.provider === 'none' ? 503 : 401).json({
      received: false,
      error: verification.reason || 'Webhook rejeté.',
    });
    return;
  }

  if (verification.provider !== 'flutterwave') {
    console.info('DOCUMIND verified payment webhook received:', {
      provider: verification.provider,
      receivedAt: new Date().toISOString(),
    });
    res.json({
      received: true,
      verified: true,
      persisted: false,
      activated: false,
      provider: verification.provider,
      note: 'Notification authentifiée reçue.',
    });
    return;
  }

  const webhookData = (req.body as {
    event?: string;
    data?: { id?: number | string; tx_ref?: string; status?: string };
  }) || {};

  const txId = webhookData.data?.id;
  const txRef = typeof webhookData.data?.tx_ref === 'string' ? webhookData.data.tx_ref.trim() : '';

  if (txId === undefined && !txRef) {
    res.status(400).json({
      received: false,
      error: 'Payload webhook Flutterwave incomplet (id et tx_ref absents).',
    });
    return;
  }

  let overrideExpectedAmountFcfa: number | undefined;
  if (txRef) {
    const refMeta = parseTransactionReference(txRef);
    if (refMeta.planId && refMeta.billingCycle) {
      try {
        overrideExpectedAmountFcfa = await getDynamicPlanPriceFcfa(
          refMeta.planId,
          refMeta.billingCycle,
        );
      } catch {
        // Fall back to built-in canonical pricing
      }
    }
  }

  const check = await verifyFlutterwaveTransaction({
    transactionId: txId,
    txRef,
    overrideExpectedAmountFcfa,
  });

  // Return 502 on transient Flutterwave API outages so Flutterwave retries automatically
  if (check.transientError) {
    console.warn('DOCUMIND webhook verification deferred (transient error):', {
      txRef,
      txId,
      reason: check.reason,
    });
    res.status(502).json({
      received: false,
      error: check.reason || 'Vérification temporairement indisponible.',
    });
    return;
  }

  if (!check.verified) {
    console.warn('DOCUMIND webhook rejected after Flutterwave verification:', {
      event: webhookData.event || 'unknown',
      txRef: check.txRef,
      txId: check.transactionId,
      reason: check.reason,
    });
    res.json({
      received: true,
      verified: false,
      persisted: false,
      activated: false,
      provider: 'flutterwave',
      reason: check.reason || 'Transaction non conforme.',
    });
    return;
  }

  try {
    const processed = await processVerifiedPayment({
      provider: 'flutterwave',
      normalizedStatus: check.normalizedStatus,
      txRef: check.txRef,
      transactionId: check.transactionId,
      amountFcfa: check.amount,
      currency: check.currency,
      planId: check.planId,
      billingCycle: check.billingCycle,
      userId: check.userId,
      userEmail: check.customerEmail,
      method: check.method,
      source: 'webhook',
    });

    console.info('DOCUMIND Flutterwave webhook processed:', {
      event: webhookData.event || 'unknown',
      txRef: processed.txRef,
      transactionId: check.transactionId,
      outcome: processed.outcome,
      alreadyProcessed: processed.alreadyProcessed,
      activated: processed.activated,
      amount: check.amount,
      currency: check.currency,
    });

    res.json({
      received: true,
      verified: true,
      persisted: processed.persisted,
      activated: processed.activated,
      alreadyProcessed: processed.alreadyProcessed,
      status: processed.status,
      provider: 'flutterwave',
      txRef: processed.txRef,
      transactionId: check.transactionId,
      expiresAt: processed.expiresAt,
      reason: processed.reason,
    });
  } catch (dbErr) {
    // Return 503 on DB/IAM failure so Flutterwave keeps retrying until resolved
    console.error('DOCUMIND webhook Firestore error:', dbErr instanceof Error ? dbErr.message : dbErr);
    res.status(503).json({
      received: false,
      verified: true,
      persisted: false,
      activated: false,
      error: isFirestorePermissionDenied(dbErr)
        ? 'Accès Firestore serveur (roles/datastore.user) manquant. Notification à réessayer.'
        : 'Erreur temporaire de persistance Firestore. Notification à réessayer.',
    });
  }
});

// File upload & extraction endpoint (PDF / DOCX / TXT)
app.post(
  '/api/files/extract',
  requireFirebaseAuth,
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Aucun fichier reçu.' });
        return;
      }
      const parsed = await parseUploadedFile(req.file);
      res.json(parsed);
    } catch (err) {
      handleApiError(res, err, 'Impossible de lire ce fichier.');
    }
  },
);

// --- CV Generator AI Endpoint ---
const cvSchema = z.object({
  language: z.enum(['fr', 'en']).default('fr'),
  mode: z.enum(['generate', 'adapt', 'improve_imported']).default('generate'),
  jobOffer: z.string().max(15000).optional().default(''),
  importedCvText: z.string().max(30000).optional().default(''),
  importedCvPdfBase64: z.string().max(14_000_000).optional(),
  cvData: z.object({
    fullName: z.string().max(120).optional().default(''),
    headline: z.string().max(160).optional().default(''),
    email: z.string().max(160).optional().default(''),
    phone: z.string().max(60).optional().default(''),
    location: z.string().max(120).optional().default(''),
    summary: z.string().max(3000).optional().default(''),
    experiences: z.array(z.object({
      role: z.string().max(160).optional().default(''),
      company: z.string().max(160).optional().default(''),
      period: z.string().max(80).optional().default(''),
      location: z.string().max(100).optional().default(''),
      description: z.string().max(3000).optional().default(''),
    })).max(20).optional().default([]),
    education: z.array(z.object({
      degree: z.string().max(160).optional().default(''),
      institution: z.string().max(160).optional().default(''),
      period: z.string().max(80).optional().default(''),
      details: z.string().max(1000).optional().default(''),
    })).max(15).optional().default([]),
    skills: z.string().max(2000).optional().default(''),
    languages: z.string().max(1000).optional().default(''),
    certifications: z.string().max(1500).optional().default(''),
    projects: z.string().max(3000).optional().default(''),
  }),
});

app.post('/api/ai/cv', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = cvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données CV invalides.', details: parsed.error.flatten() });
    return;
  }

  try {
    const provider = getAIProvider();
    const { language, mode, jobOffer, importedCvText, importedCvPdfBase64, cvData } = parsed.data;

    const multimodalParts: MultimodalInputPart[] = [];
    if (importedCvPdfBase64) {
      multimodalParts.push({
        type: 'document',
        mimeType: 'application/pdf',
        base64Data: importedCvPdfBase64,
      });
    }

    const prompt = [
      `Mode demandé : ${mode}`,
      jobOffer ? `Offre d'emploi cible :\n${jobOffer}` : '',
      importedCvText ? `Texte d'un CV importé à améliorer (sans rien inventer) :\n${importedCvText}` : '',
      importedCvPdfBase64 ? `Un CV au format PDF est joint en pièce jointe : extrais et améliore uniquement les informations réellement présentes.` : '',
      `Données saisies par le candidat :\n${JSON.stringify(cvData, null, 2)}`,
      `Retourne un objet JSON avec :
- improvedSummary : résumé professionnel concis et impactant (3-4 phrases max) basé UNIQUEMENT sur les faits fournis.
- improvedExperiences : tableau d'objets { role, company, period, location, description } reprenant EXACTEMENT les expériences fournies avec une rédaction améliorée et corrigée (si aucune expérience n'est fournie, retourne un tableau vide).
- improvedSkills : liste reformulée/catégorisée des compétences réellement mentionnées.
- suggestions : tableau de 3 à 6 conseils concrets d'amélioration adaptés au poste cible.
- missingInfo : tableau des informations manquantes que l'utilisateur doit compléter (ne jamais inventer).`,
    ].filter(Boolean).join('\n\n');

    const result = await provider.generateJson<{
      improvedSummary: string;
      improvedExperiences: Array<{ role: string; company: string; period: string; location: string; description: string }>;
      improvedSkills: string;
      suggestions: string[];
      missingInfo: string[];
    }>({
      systemInstruction: getCvSystemInstruction(language),
      prompt,
      multimodalParts: multimodalParts.length > 0 ? multimodalParts : undefined,
      thinkingLevel: 'low',
      schema: {
        type: 'object',
        properties: {
          improvedSummary: { type: 'string' },
          improvedExperiences: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                role: { type: 'string' },
                company: { type: 'string' },
                period: { type: 'string' },
                location: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['role', 'company', 'period', 'location', 'description'],
            },
          },
          improvedSkills: { type: 'string' },
          suggestions: { type: 'array', items: { type: 'string' } },
          missingInfo: { type: 'array', items: { type: 'string' } },
        },
        required: ['improvedSummary', 'improvedExperiences', 'improvedSkills', 'suggestions', 'missingInfo'],
      },
    });

    res.json({ ...result.data, provider: result.provider, model: result.model });
  } catch (err) {
    handleApiError(res, err, 'Erreur lors de l’optimisation du CV.');
  }
});

// --- Cover Letter Generator AI Endpoint ---
const coverLetterSchema = z.object({
  language: z.enum(['fr', 'en']).default('fr'),
  style: z.enum(['classique', 'moderne', 'concis', 'tres_professionnel']).default('moderne'),
  candidateName: z.string().min(1).max(120),
  candidateContact: z.string().max(300).optional().default(''),
  candidateProfile: z.string().max(2500).optional().default(''),
  jobTitle: z.string().min(1).max(160),
  companyName: z.string().min(1).max(160),
  recipientName: z.string().max(120).optional().default(''),
  city: z.string().max(100).optional().default(''),
  jobOffer: z.string().max(10000).optional().default(''),
  relevantExperiences: z.string().max(4000).optional().default(''),
  skills: z.string().max(2000).optional().default(''),
  motivations: z.string().max(2500).optional().default(''),
});

app.post('/api/ai/cover-letter', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = coverLetterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez renseigner au minimum votre nom, le poste et l’entreprise.' });
    return;
  }

  try {
    const provider = getAIProvider();
    const d = parsed.data;
    const prompt = `Rédige une lettre de motivation personnalisée à partir de ces informations réelles :
- Candidat : ${d.candidateName}
- Contact : ${d.candidateContact || '[À compléter]'}
- Ville : ${d.city || '[À compléter]'}
- Profil actuel : ${d.candidateProfile || '[Non précisé]'}
- Poste visé : ${d.jobTitle}
- Entreprise : ${d.companyName}
- Destinataire : ${d.recipientName || '[À compléter : Responsable recrutement]'}
- Offre d'emploi / contexte : ${d.jobOffer || '[Non fournie]'}
- Expériences pertinentes : ${d.relevantExperiences || '[Non précisées]'}
- Compétences : ${d.skills || '[Non précisées]'}
- Motivations : ${d.motivations || '[Non précisées]'}`;

    const result = await provider.generateJson<{
      subject: string;
      letterHtml: string;
      missingDetails: string[];
      tips: string[];
    }>({
      systemInstruction: getCoverLetterSystemInstruction(d.language, d.style),
      prompt,
      thinkingLevel: 'low',
      schema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          letterHtml: { type: 'string' },
          missingDetails: { type: 'array', items: { type: 'string' } },
          tips: { type: 'array', items: { type: 'string' } },
        },
        required: ['subject', 'letterHtml', 'missingDetails', 'tips'],
      },
    });

    res.json({
      subject: result.data.subject,
      letterHtml: sanitizeAiHtml(result.data.letterHtml),
      missingDetails: result.data.missingDetails,
      tips: result.data.tips,
      provider: result.provider,
      model: result.model,
    });
  } catch (err) {
    handleApiError(res, err, 'Erreur lors de la génération de la lettre.');
  }
});

// --- Academic Generator AI Endpoint ---
const academicSchema = z.object({
  language: z.enum(['fr', 'en']).default('fr'),
  docType: z.enum([
    'expose',
    'rapport_stage',
    'memoire',
    'projet_tutore',
    'travail_recherche',
    'plan_memoire',
    'proposition_recherche',
    'resume',
    'synthese',
    'bibliographie',
  ]),
  action: z.enum(['generate', 'outline', 'expand_section', 'rephrase', 'correct', 'summarize']).default('generate'),
  topic: z.string().min(3).max(400),
  academicLevel: z.string().max(120).optional().default('Licence / Master'),
  institution: z.string().max(160).optional().default(''),
  problemStatement: z.string().max(3000).optional().default(''),
  existingNotes: z.string().max(25000).optional().default(''),
  targetSection: z.string().max(500).optional().default(''),
  citationStyle: z.enum(['APA', 'ISO 690', 'Chicago', 'Autre']).default('APA'),
});

app.post('/api/ai/academic', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = academicSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez renseigner un sujet académique valide (au moins 3 caractères).' });
    return;
  }

  try {
    const provider = getAIProvider();
    const d = parsed.data;
    const prompt = `Action académique demandée : ${d.action}
Type de document : ${d.docType}
Sujet / Thème : ${d.topic}
Niveau académique : ${d.academicLevel}
Établissement / Filière : ${d.institution || '[Non précisé]'}
Problématique / Objectifs : ${d.problemStatement || '[À préciser]'}
Section ciblée (si développement) : ${d.targetSection || '[Ensemble du document]'}
Norme bibliographique : ${d.citationStyle}
Notes / Contenu existant fourni par l'utilisateur :
${d.existingNotes || '[Aucune note fournie — structure méthodologique attendue]'}

Consigne : Produis un JSON avec :
- title : titre académique soigné
- outline : tableau des chapitres/sections numérotés
- contentHtml : contenu HTML structuré et riche (incluant un tableau méthodologique si pertinent)
- verificationWarnings : avertissements sur les références bibliographiques ou données empiriques à vérifier impérativement par l'auteur.`;

    const result = await provider.generateJson<{
      title: string;
      outline: string[];
      contentHtml: string;
      verificationWarnings: string[];
    }>({
      systemInstruction: getAcademicSystemInstruction(d.language, d.docType),
      prompt,
      thinkingLevel: 'medium',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          outline: { type: 'array', items: { type: 'string' } },
          contentHtml: { type: 'string' },
          verificationWarnings: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'outline', 'contentHtml', 'verificationWarnings'],
      },
    });

    res.json({
      title: result.data.title,
      outline: result.data.outline,
      contentHtml: sanitizeAiHtml(result.data.contentHtml),
      verificationWarnings: result.data.verificationWarnings,
      provider: result.provider,
      model: result.model,
    });
  } catch (err) {
    handleApiError(res, err, 'Erreur lors de la génération académique.');
  }
});

// --- Grounded Document Assistant AI Endpoint ---
const assistantSchema = z.object({
  language: z.enum(['fr', 'en']).default('fr'),
  action: z.enum([
    'question',
    'summarize',
    'extract',
    'correct',
    'rephrase',
    'translate_en',
    'translate_fr',
    'simplify',
    'compare',
    'inconsistencies',
    'structure_notes',
  ]).default('question'),
  question: z.string().min(1).max(6000),
  documentText: z.string().max(60000).optional().default(''),
  documentName: z.string().max(200).optional().default('Document A'),
  pdfBase64: z.string().max(14_000_000).optional(),
  secondaryDocumentText: z.string().max(60000).optional().default(''),
  secondaryDocumentName: z.string().max(200).optional().default('Document B'),
  secondaryPdfBase64: z.string().max(14_000_000).optional(),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(4000),
  })).max(12).optional().default([]),
});

app.post('/api/ai/assistant', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const detail = firstIssue ? ` (${firstIssue.path.join('.') || 'données'})` : '';
    res.status(400).json({ error: `Requête invalide pour l’assistant documentaire${detail}.` });
    return;
  }

  try {
    const provider = getAIProvider();
    const d = parsed.data;

    const multimodalParts: MultimodalInputPart[] = [];
    if (d.pdfBase64) {
      multimodalParts.push({
        type: 'text',
        text: `=== Document A (PDF) : ${d.documentName} ===`,
      });
      multimodalParts.push({
        type: 'document',
        mimeType: 'application/pdf',
        base64Data: d.pdfBase64,
      });
    }
    if (d.secondaryPdfBase64) {
      multimodalParts.push({
        type: 'text',
        text: `=== Document B (PDF) : ${d.secondaryDocumentName} ===`,
      });
      multimodalParts.push({
        type: 'document',
        mimeType: 'application/pdf',
        base64Data: d.secondaryPdfBase64,
      });
    }

    const historyText = d.history.length > 0
      ? `Historique récent de l'échange :\n${d.history.map((m) => `${m.role === 'user' ? 'Utilisateur' : 'Assistant'} : ${m.content}`).join('\n')}`
      : '';

    const docsContext = [
      d.documentText ? `=== ${d.documentName} ===\n${d.documentText}` : '',
      d.secondaryDocumentText ? `=== ${d.secondaryDocumentName} ===\n${d.secondaryDocumentText}` : '',
      !d.documentText && !d.pdfBase64 && !d.secondaryDocumentText && !d.secondaryPdfBase64
        ? '[Aucun document joint : traite uniquement le texte présent dans la demande.]'
        : '',
    ].filter(Boolean).join('\n\n');

    const prompt = [docsContext, historyText, `Demande utilisateur : ${d.question}`]
      .filter(Boolean)
      .join('\n\n');

    const response = await provider.generateText({
      systemInstruction: getAssistantSystemInstruction(d.language, d.action),
      prompt,
      multimodalParts: multimodalParts.length > 0 ? multimodalParts : undefined,
      thinkingLevel: 'low',
    });

    res.json({
      answer: response.text,
      provider: response.provider,
      model: response.model,
    });
  } catch (err) {
    handleApiError(res, err, 'Erreur lors de l’analyse du document.');
  }
});

// --- Rich Editor Inline AI Action Endpoint ---
const editorActionSchema = z.object({
  language: z.enum(['fr', 'en']).default('fr'),
  action: z.enum([
    'correct',
    'rephrase',
    'summarize',
    'expand',
    'simplify',
    'improve_style',
    'continue',
  ]),
  selectedText: z.string().min(1).max(30000),
  documentContext: z.string().max(15000).optional().default(''),
});

app.post('/api/ai/editor-action', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = editorActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Sélectionnez ou saisissez du texte avant d’appliquer une action IA.' });
    return;
  }

  try {
    const provider = getAIProvider();
    const d = parsed.data;
    const prompt = [
      d.documentContext ? `Contexte général du document (extrait) :\n${d.documentContext.slice(0, 6000)}` : '',
      `Texte ciblé :\n${d.selectedText}`,
    ].filter(Boolean).join('\n\n');

    const response = await provider.generateText({
      systemInstruction: getEditorActionSystemInstruction(d.action, d.language),
      prompt,
      thinkingLevel: 'low',
    });

    res.json({
      suggestedHtml: sanitizeAiHtml(response.text),
      provider: response.provider,
      model: response.model,
    });
  } catch (err) {
    handleApiError(res, err, 'Erreur lors du traitement IA dans l’éditeur.');
  }
});

// Multer error handler
app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Le fichier dépasse la limite maximale de 10 Mo.' });
      return;
    }
    res.status(400).json({ error: `Erreur lors du téléversement du fichier (${err.code}).` });
    return;
  }
  next(err);
});

// Ensure unknown API routes always return JSON 404 (never index.html)
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route API introuvable.' });
});

async function startServer() {
  const distPath = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const shouldServeStatic =
    process.env.SERVE_STATIC !== 'false' && fs.existsSync(distIndexPath);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (shouldServeStatic) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    app.get('/', (_req: Request, res: Response) => {
      res.json({
        ok: true,
        service: 'documind-api',
        mode: 'api-only',
        health: '/api/health',
      });
    });
    app.get('*', (_req: Request, res: Response) => {
      res.status(404).json({ error: 'Route introuvable (mode API uniquement).' });
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    const mode = process.env.NODE_ENV !== 'production' ? 'dev' : shouldServeStatic ? 'production-fullstack' : 'production-api-only';
    console.log(`DOCUMIND AI server running on http://0.0.0.0:${PORT} (${mode})`);
    if (process.env.NODE_ENV === 'production' && allowedOrigins.size === 0) {
      console.warn('DOCUMIND warning: APP_URL / CORS_ORIGINS are empty. Cross-origin frontend requests will be blocked by CORS.');
    }
  });

  const shutdown = (signal: string) => {
    console.info(`DOCUMIND AI received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start DOCUMIND AI server:', err);
  process.exit(1);
});
