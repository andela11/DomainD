import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  ActivityLog,
  AIRequestLog,
  AssistantMessage,
  AssistantSession,
  AuditLogRecord,
  DocumentCategory,
  DocumentRecord,
  DocumentStatus,
  DocumentTemplate,
  DocumentVersion,
  Folder,
  FolderColor,
  Locale,
  OfficialPlanId,
  PaymentMethod,
  PaymentRecord,
  PlanConfig,
  SubscriptionRecord,
  SubscriptionRequest,
  UploadedFileRecord,
  UserProfile,
  UserRole,
} from '../types/documind.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { isPrimaryAdminEmail, PRIMARY_ADMIN_EMAIL } from './permissions.ts';
import { countWords, htmlToPlainText, sanitizeHtml } from './sanitizeHtml.ts';

// --- User Profiles ---
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function createInitialUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  preferredLocale?: Locale;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const cleanName = params.displayName.trim().slice(0, 120) || params.email.split('@')[0] || 'Utilisateur';
  const payload = {
    uid: params.uid,
    email: params.email.trim().slice(0, 200),
    displayName: cleanName,
    role: 'user' as const,
    plan: 'free' as const,
    preferredLocale: params.preferredLocale ?? ('fr' as const),
    aiUsedThisMonth: 0,
    aiQuotaLimit: 25,
    docQuotaLimit: 20,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const userRef = doc(db, 'users', params.uid);
    const alreadyExists = await getDoc(userRef);
    if (alreadyExists.exists()) {
      return alreadyExists.data() as UserProfile;
    }
    await setDoc(userRef, payload);
    const created = await getDoc(userRef);
    return created.data() as UserProfile;
  } catch (err) {
    // If a concurrent login listener created the doc first, read and return it instead of failing
    try {
      const existingSnap = await getDoc(doc(db, 'users', params.uid));
      if (existingSnap.exists()) {
        return existingSnap.data() as UserProfile;
      }
    } catch {
      // Fall through to structured error handler below
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  fields: {
    displayName?: string;
    preferredLocale?: Locale;
    profession?: string;
    institution?: string;
    city?: string;
    phone?: string;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.displayName !== undefined) sanitized.displayName = fields.displayName.trim().slice(0, 120) || 'Utilisateur';
  if (fields.preferredLocale !== undefined) sanitized.preferredLocale = fields.preferredLocale;
  if (fields.profession !== undefined) sanitized.profession = fields.profession.trim().slice(0, 120);
  if (fields.institution !== undefined) sanitized.institution = fields.institution.trim().slice(0, 160);
  if (fields.city !== undefined) sanitized.city = fields.city.trim().slice(0, 100);
  if (fields.phone !== undefined) sanitized.phone = fields.phone.trim().slice(0, 40);

  try {
    await updateDoc(doc(db, 'users', uid), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function consumeOneAiQuota(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      aiUsedThisMonth: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Surface gracefully if quota reached
    console.warn('Quota update warning:', err);
  }
}

// --- Folders ---
export async function listFolders(uid: string): Promise<Folder[]> {
  try {
    const q = query(
      collection(db, 'folders'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Folder, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'folders');
  }
}

export async function createFolder(
  uid: string,
  name: string,
  color: FolderColor = 'blue',
  description = '',
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'folders'), {
      ownerId: uid,
      name: name.trim().slice(0, 80),
      description: description.trim().slice(0, 240),
      color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, 'folder_created', `Dossier créé : ${name.trim()}`, 'folder', '');
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'folders');
  }
}

export async function deleteFolder(folderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'folders', folderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `folders/${folderId}`);
  }
}

// --- Documents ---
export async function listDocuments(uid: string, maxItems = 100): Promise<DocumentRecord[]> {
  try {
    const q = query(
      collection(db, 'documents'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'documents');
  }
}

export async function getDocumentById(documentId: string): Promise<DocumentRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'documents', documentId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<DocumentRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `documents/${documentId}`);
  }
}

export async function createDocument(params: {
  ownerId: string;
  folderId?: string;
  title: string;
  category: DocumentCategory;
  templateId?: string;
  language?: Locale;
  status?: DocumentStatus;
  contentHtml: string;
  versionSummary?: string;
}): Promise<string> {
  const safeHtml = sanitizeHtml(params.contentHtml).slice(0, 180000);
  const plainText = htmlToPlainText(safeHtml).slice(0, 100000);
  const wordCount = countWords(plainText);
  const title = params.title.trim().slice(0, 200) || 'Document sans titre';

  try {
    const ref = await addDoc(collection(db, 'documents'), {
      ownerId: params.ownerId,
      folderId: (params.folderId || '').slice(0, 128),
      title,
      category: params.category,
      templateId: (params.templateId || 'modern').slice(0, 60),
      language: params.language ?? 'fr',
      status: params.status ?? 'draft',
      contentHtml: safeHtml,
      plainText,
      wordCount,
      versionCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, 'documents', ref.id, 'versions'), {
      documentId: ref.id,
      ownerId: params.ownerId,
      versionNumber: 1,
      title,
      summary: (params.versionSummary || 'Création initiale').slice(0, 240),
      contentHtml: safeHtml,
      createdAt: serverTimestamp(),
    });

    await logActivity(params.ownerId, 'document_created', title, params.category, ref.id);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'documents');
  }
}

export async function updateDocument(
  documentId: string,
  ownerId: string,
  updates: {
    title?: string;
    folderId?: string;
    category?: DocumentCategory;
    templateId?: string;
    language?: Locale;
    status?: DocumentStatus;
    contentHtml?: string;
  },
  saveVersion = false,
  currentVersionCount = 1,
  versionSummary = 'Modification enregistrée',
): Promise<number> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.title !== undefined) payload.title = updates.title.trim().slice(0, 200) || 'Document sans titre';
  if (updates.folderId !== undefined) payload.folderId = updates.folderId.slice(0, 128);
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.templateId !== undefined) payload.templateId = updates.templateId.slice(0, 60);
  if (updates.language !== undefined) payload.language = updates.language;
  if (updates.status !== undefined) payload.status = updates.status;

  let safeHtml: string | undefined;
  if (updates.contentHtml !== undefined) {
    safeHtml = sanitizeHtml(updates.contentHtml).slice(0, 180000);
    const plainText = htmlToPlainText(safeHtml).slice(0, 100000);
    payload.contentHtml = safeHtml;
    payload.plainText = plainText;
    payload.wordCount = countWords(plainText);
  }

  let nextVersion = currentVersionCount;
  if (saveVersion) {
    nextVersion = currentVersionCount + 1;
    payload.versionCount = nextVersion;
  }

  try {
    await updateDoc(doc(db, 'documents', documentId), payload);

    if (saveVersion && safeHtml !== undefined) {
      await addDoc(collection(db, 'documents', documentId, 'versions'), {
        documentId,
        ownerId,
        versionNumber: nextVersion,
        title: (updates.title || 'Document').trim().slice(0, 200),
        summary: versionSummary.slice(0, 240),
        contentHtml: safeHtml,
        createdAt: serverTimestamp(),
      });
    }

    return nextVersion;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `documents/${documentId}`);
  }
}

export async function deleteDocument(documentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'documents', documentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documents/${documentId}`);
  }
}

export async function listDocumentVersions(documentId: string, ownerId: string): Promise<DocumentVersion[]> {
  try {
    const q = query(
      collection(db, 'documents', documentId, 'versions'),
      where('ownerId', '==', ownerId),
      orderBy('versionNumber', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentVersion, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `documents/${documentId}/versions`);
  }
}

// --- Assistant Sessions & Messages ---
export async function listAssistantSessions(uid: string): Promise<AssistantSession[]> {
  try {
    const q = query(
      collection(db, 'assistantSessions'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AssistantSession, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'assistantSessions');
  }
}

export async function createAssistantSession(params: {
  ownerId: string;
  title: string;
  sourceFileName: string;
  sourceFileType: string;
  sourceTextExcerpt: string;
  secondaryFileName?: string;
  secondaryTextExcerpt?: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'assistantSessions'), {
      ownerId: params.ownerId,
      title: params.title.trim().slice(0, 160) || 'Analyse documentaire',
      sourceFileName: params.sourceFileName.slice(0, 200),
      sourceFileType: params.sourceFileType.slice(0, 40),
      sourceTextExcerpt: params.sourceTextExcerpt.slice(0, 60000),
      secondaryFileName: (params.secondaryFileName || '').slice(0, 200),
      secondaryTextExcerpt: (params.secondaryTextExcerpt || '').slice(0, 40000),
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'assistantSessions');
  }
}

export async function addAssistantMessage(params: {
  sessionId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  actionType: string;
  currentCount: number;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'assistantSessions', params.sessionId, 'messages'), {
      sessionId: params.sessionId,
      ownerId: params.ownerId,
      role: params.role,
      content: params.content.slice(0, 30000),
      actionType: params.actionType.slice(0, 60),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'assistantSessions', params.sessionId), {
      messageCount: params.currentCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assistantSessions/${params.sessionId}/messages`);
  }
}

export async function listAssistantMessages(sessionId: string, ownerId: string): Promise<AssistantMessage[]> {
  try {
    const q = query(
      collection(db, 'assistantSessions', sessionId, 'messages'),
      where('ownerId', '==', ownerId),
      orderBy('createdAt', 'asc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AssistantMessage, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `assistantSessions/${sessionId}/messages`);
  }
}

// --- Activity Logs ---
export async function logActivity(
  ownerId: string,
  type: ActivityLog['type'],
  title: string,
  category: string,
  documentId = '',
): Promise<void> {
  try {
    await addDoc(collection(db, 'activities'), {
      ownerId,
      type,
      title: title.trim().slice(0, 200) || 'Activité',
      category: category.slice(0, 60),
      documentId: documentId.slice(0, 128),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Activity log skipped:', err);
  }
}

export async function listActivities(uid: string, maxItems = 15): Promise<ActivityLog[]> {
  try {
    const q = query(
      collection(db, 'activities'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'activities');
  }
}

// --- Subscription Requests ---
export async function createSubscriptionRequest(params: {
  ownerId: string;
  userEmail: string;
  requestedPlan: 'personal' | 'pro' | 'business' | 'student' | 'enterprise';
  billingCycle: 'monthly' | 'annual';
  paymentPreference: PaymentMethod;
  phone: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'subscriptionRequests'), {
      ownerId: params.ownerId,
      userEmail: params.userEmail.slice(0, 200),
      requestedPlan: params.requestedPlan,
      billingCycle: params.billingCycle,
      paymentPreference: params.paymentPreference,
      phone: params.phone.trim().slice(0, 40),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(params.ownerId, 'plan_request', `Demande d'offre ${params.requestedPlan}`, 'billing', '');
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'subscriptionRequests');
  }
}

export async function listMySubscriptionRequests(uid: string): Promise<SubscriptionRequest[]> {
  try {
    const q = query(
      collection(db, 'subscriptionRequests'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRequest, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscriptionRequests');
  }
}

// --- Plans (Public read, Admin write) ---
export async function listPlans(): Promise<PlanConfig[]> {
  try {
    const snap = await getDocs(collection(db, 'plans'));
    return snap.docs.map((d) => {
      const data = d.data() as Omit<PlanConfig, 'id'>;
      return { ...data, id: d.id as OfficialPlanId };
    });
  } catch (err) {
    console.warn('Could not load remote plans, using defaults:', err);
    return [];
  }
}

export async function upsertPlan(plan: Omit<PlanConfig, 'updatedAt' | 'highlighted'>): Promise<void> {
  try {
    await setDoc(doc(db, 'plans', plan.id), {
      id: plan.id,
      name: plan.name.trim().slice(0, 80),
      audience: plan.audience.trim().slice(0, 160),
      priceMonthlyFcfa: Math.max(0, Math.round(plan.priceMonthlyFcfa)),
      priceAnnualFcfa: Math.max(0, Math.round(plan.priceAnnualFcfa)),
      aiQuotaLimit: Math.max(0, Math.round(plan.aiQuotaLimit)),
      docQuotaLimit: Math.max(0, Math.round(plan.docQuotaLimit)),
      features: plan.features.slice(0, 15).map((f) => f.trim().slice(0, 160)).filter(Boolean),
      active: Boolean(plan.active),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `plans/${plan.id}`);
  }
}

// --- Payments ---
export async function createPendingPayment(params: {
  ownerId: string;
  userEmail: string;
  txRef: string;
  provider: string;
  method: PaymentMethod;
  planId: 'personal' | 'pro' | 'business';
  billingCycle: 'monthly' | 'annual';
  amountFcfa: number;
  phone: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'payments'), {
      ownerId: params.ownerId,
      userEmail: params.userEmail.slice(0, 200),
      txRef: params.txRef.slice(0, 120),
      provider: params.provider.slice(0, 60) || 'pending_config',
      method: params.method,
      planId: params.planId,
      billingCycle: params.billingCycle,
      amountFcfa: Math.max(0, Math.round(params.amountFcfa)),
      currency: 'XAF',
      status: 'pending',
      phone: params.phone.trim().slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'payments');
  }
}

export async function listMyPayments(uid: string): Promise<PaymentRecord[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function listAllPayments(maxItems = 100): Promise<PaymentRecord[]> {
  try {
    const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function adminUpdatePaymentStatus(
  paymentId: string,
  status: PaymentRecord['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'payments', paymentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payments/${paymentId}`);
  }
}

// --- Subscriptions ---
export async function listAllSubscriptions(maxItems = 100): Promise<SubscriptionRecord[]> {
  try {
    const q = query(collection(db, 'subscriptions'), orderBy('updatedAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscriptions');
  }
}

export async function adminCreateSubscription(params: {
  ownerId: string;
  planId: OfficialPlanId;
  billingCycle: 'monthly' | 'annual';
  daysValid: number;
}): Promise<string> {
  try {
    const expiresDate = new Date(Date.now() + params.daysValid * 86_400_000);
    const ref = await addDoc(collection(db, 'subscriptions'), {
      ownerId: params.ownerId,
      planId: params.planId,
      status: 'active',
      billingCycle: params.billingCycle,
      autoRenew: false,
      startedAt: Timestamp.now(),
      expiresAt: Timestamp.fromDate(expiresDate),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'subscriptions');
  }
}

// --- Document Templates ---
export async function listDocumentTemplates(includeInactive = false): Promise<DocumentTemplate[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'documentTemplates'), orderBy('updatedAt', 'desc'), limit(100))
      : query(
          collection(db, 'documentTemplates'),
          where('active', '==', true),
          limit(100),
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentTemplate, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'documentTemplates');
  }
}

export async function adminCreateTemplate(params: {
  title: string;
  category: DocumentCategory;
  description: string;
  tier: OfficialPlanId;
  contentHtml: string;
  active: boolean;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'documentTemplates'), {
      title: params.title.trim().slice(0, 120),
      category: params.category,
      description: params.description.trim().slice(0, 300),
      tier: params.tier,
      contentHtml: sanitizeHtml(params.contentHtml).slice(0, 80000),
      active: Boolean(params.active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'documentTemplates');
  }
}

export async function adminUpdateTemplate(
  templateId: string,
  params: Partial<{
    title: string;
    category: DocumentCategory;
    description: string;
    tier: OfficialPlanId;
    contentHtml: string;
    active: boolean;
  }>,
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (params.title !== undefined) payload.title = params.title.trim().slice(0, 120);
  if (params.category !== undefined) payload.category = params.category;
  if (params.description !== undefined) payload.description = params.description.trim().slice(0, 300);
  if (params.tier !== undefined) payload.tier = params.tier;
  if (params.contentHtml !== undefined) payload.contentHtml = sanitizeHtml(params.contentHtml).slice(0, 80000);
  if (params.active !== undefined) payload.active = Boolean(params.active);

  try {
    await updateDoc(doc(db, 'documentTemplates', templateId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `documentTemplates/${templateId}`);
  }
}

export async function adminDeleteTemplate(templateId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'documentTemplates', templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documentTemplates/${templateId}`);
  }
}

// --- AI Request Logs ---
export async function logAIRequest(params: {
  ownerId: string;
  operationType: AIRequestLog['operationType'];
  provider: string;
  model: string;
  status: AIRequestLog['status'];
  estimatedCostFcfa?: number;
  errorMessage?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'aiRequests'), {
      ownerId: params.ownerId,
      operationType: params.operationType,
      provider: params.provider.slice(0, 40) || 'gemini',
      model: params.model.slice(0, 80) || 'gemini-helium',
      status: params.status,
      estimatedCostFcfa: Math.max(0, Number((params.estimatedCostFcfa ?? 2).toFixed(2))),
      errorMessage: (params.errorMessage || '').slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('AI request log skipped:', err);
  }
}

export async function listAllAIRequests(maxItems = 150): Promise<AIRequestLog[]> {
  try {
    const q = query(collection(db, 'aiRequests'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AIRequestLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'aiRequests');
  }
}

// --- Uploaded Files Metadata ---
export async function logUploadedFile(params: {
  ownerId: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  sizeBytes: number;
  purpose: UploadedFileRecord['purpose'];
}): Promise<void> {
  try {
    await addDoc(collection(db, 'uploadedFiles'), {
      ownerId: params.ownerId,
      fileName: params.fileName.slice(0, 200),
      fileType: params.fileType,
      sizeBytes: Math.max(0, Math.round(params.sizeBytes)),
      purpose: params.purpose,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Uploaded file log skipped:', err);
  }
}

// --- Audit Logs ---
export async function writeAuditLog(params: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorId: params.actorId,
      actorEmail: params.actorEmail.slice(0, 200),
      action: params.action.slice(0, 120),
      targetType: params.targetType.slice(0, 60),
      targetId: params.targetId.slice(0, 128),
      details: params.details.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log skipped:', err);
  }
}

export async function listAuditLogs(maxItems = 120): Promise<AuditLogRecord[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

// --- Admin Management ---
export async function listAllUsers(maxItems = 200): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function listAllDocumentsAdmin(maxItems = 200): Promise<DocumentRecord[]> {
  try {
    const q = query(collection(db, 'documents'), orderBy('updatedAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'documents');
  }
}

export async function listAllSubscriptionRequests(maxItems = 100): Promise<SubscriptionRequest[]> {
  try {
    const q = query(
      collection(db, 'subscriptionRequests'),
      orderBy('createdAt', 'desc'),
      limit(maxItems),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRequest, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscriptionRequests');
  }
}

export async function adminUpdateUser(
  uid: string,
  updates: Partial<{
    role: UserRole;
    plan: UserProfile['plan'];
    suspended: boolean;
    aiQuotaLimit: number;
    docQuotaLimit: number;
    aiUsedThisMonth: number;
    planExpiresAt: Timestamp;
  }>,
  targetEmail?: string,
): Promise<void> {
  if (updates.role === 'admin' && !isPrimaryAdminEmail(targetEmail)) {
    throw new Error(`Seul le compte ${PRIMARY_ADMIN_EMAIL} peut recevoir le rôle Administrateur.`);
  }
  if (targetEmail && isPrimaryAdminEmail(targetEmail) && updates.suspended === true) {
    throw new Error(`Le compte administrateur principal (${PRIMARY_ADMIN_EMAIL}) ne peut pas être suspendu.`);
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminReviewSubscriptionRequest(params: {
  request: SubscriptionRequest;
  decision: 'approved' | 'rejected';
  adminUid: string;
  adminEmail: string;
  aiQuotaLimit?: number;
  docQuotaLimit?: number;
}): Promise<void> {
  const { request, decision, adminUid, adminEmail } = params;
  try {
    await updateDoc(doc(db, 'subscriptionRequests', request.id), {
      status: decision,
      updatedAt: serverTimestamp(),
    });

    if (decision === 'approved') {
      const normalizedPlan: OfficialPlanId =
        request.requestedPlan === 'student'
          ? 'personal'
          : request.requestedPlan === 'enterprise'
            ? 'business'
            : request.requestedPlan;
      const defaultQuotas: Record<OfficialPlanId, { ai: number; doc: number }> = {
        free: { ai: 25, doc: 20 },
        personal: { ai: 150, doc: 120 },
        pro: { ai: 600, doc: 500 },
        business: { ai: 2500, doc: 5000 },
      };
      const daysValid = request.billingCycle === 'annual' ? 365 : 30;
      const expiresAt = Timestamp.fromDate(new Date(Date.now() + daysValid * 86_400_000));

      await adminUpdateUser(request.ownerId, {
        plan: normalizedPlan,
        aiQuotaLimit: params.aiQuotaLimit ?? defaultQuotas[normalizedPlan].ai,
        docQuotaLimit: params.docQuotaLimit ?? defaultQuotas[normalizedPlan].doc,
        aiUsedThisMonth: 0,
        planExpiresAt: expiresAt,
      });

      await adminCreateSubscription({
        ownerId: request.ownerId,
        planId: normalizedPlan,
        billingCycle: request.billingCycle,
        daysValid,
      });
    }

    await writeAuditLog({
      actorId: adminUid,
      actorEmail: adminEmail,
      action: decision === 'approved' ? 'subscription_approved' : 'subscription_rejected',
      targetType: 'subscriptionRequest',
      targetId: request.id,
      details: `${request.userEmail} — ${request.requestedPlan} (${request.billingCycle})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subscriptionRequests/${request.id}`);
  }
}

// --- GDPR / Privacy User Controls ---
export async function exportAllUserDataJson(uid: string): Promise<string> {
  const [profile, docs, folders, activities, requests, payments] = await Promise.all([
    getUserProfile(uid),
    listDocuments(uid, 500),
    listFolders(uid),
    listActivities(uid, 100),
    listMySubscriptionRequests(uid),
    listMyPayments(uid),
  ]);

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      service: 'DOCUMIND AI',
      profile,
      folders,
      documents: docs,
      activities,
      subscriptionRequests: requests,
      payments,
    },
    null,
    2,
  );
}

export async function requestAccountDeletion(uid: string): Promise<void> {
  const [docs, folders, activities] = await Promise.all([
    listDocuments(uid, 500),
    listFolders(uid),
    listActivities(uid, 100),
  ]);

  await Promise.all([
    ...docs.map((d) => deleteDoc(doc(db, 'documents', d.id))),
    ...folders.map((f) => deleteDoc(doc(db, 'folders', f.id))),
    ...activities.map((a) => deleteDoc(doc(db, 'activities', a.id))),
  ]);

  await updateDoc(doc(db, 'users', uid), {
    accountDeletionRequested: true,
    updatedAt: serverTimestamp(),
  });
}
