import type { Timestamp } from 'firebase/firestore';

export type Locale = 'fr' | 'en';
export type UserRole = 'user' | 'manager' | 'admin';
export type PlanId = 'free' | 'personal' | 'pro' | 'business' | 'student' | 'enterprise';
export type OfficialPlanId = 'free' | 'personal' | 'pro' | 'business';
export type DocumentCategory = 'cv' | 'cover_letter' | 'academic' | 'professional' | 'note';
export type DocumentStatus = 'draft' | 'final' | 'archived';
export type FolderColor = 'navy' | 'blue' | 'violet' | 'slate' | 'emerald';
export type PaymentMethod = 'mtn_momo' | 'orange_money' | 'card';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded' | 'expired' | 'unconfigured';

export type RouteKey =
  | 'home'
  | 'features'
  | 'pricing'
  | 'login'
  | 'register'
  | 'forgot_password'
  | 'dashboard'
  | 'cv_generator'
  | 'cover_letter'
  | 'academic'
  | 'assistant'
  | 'templates'
  | 'editor'
  | 'library'
  | 'document_detail'
  | 'profile'
  | 'admin'
  | 'privacy'
  | 'terms'
  | 'data_retention';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  plan: PlanId;
  preferredLocale: Locale;
  profession?: string;
  institution?: string;
  city?: string;
  phone?: string;
  aiUsedThisMonth: number;
  aiQuotaLimit: number;
  docQuotaLimit: number;
  suspended?: boolean;
  accountDeletionRequested?: boolean;
  planExpiresAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlanConfig {
  id: OfficialPlanId;
  name: string;
  audience: string;
  priceMonthlyFcfa: number;
  priceAnnualFcfa: number;
  aiQuotaLimit: number;
  docQuotaLimit: number;
  features: string[];
  highlighted?: boolean;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface SubscriptionRecord {
  id: string;
  ownerId: string;
  planId: OfficialPlanId;
  status: 'active' | 'pending' | 'expired' | 'cancelled';
  billingCycle: 'monthly' | 'annual';
  autoRenew: boolean;
  startedAt?: Timestamp;
  expiresAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  userEmail: string;
  txRef: string;
  provider: string;
  method: PaymentMethod;
  planId: 'personal' | 'pro' | 'business';
  billingCycle: 'monthly' | 'annual';
  amountFcfa: number;
  currency: 'XAF';
  status: Exclude<PaymentStatus, 'unconfigured'>;
  phone: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DocumentTemplate {
  id: string;
  title: string;
  category: DocumentCategory;
  description: string;
  tier: OfficialPlanId;
  contentHtml: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AIRequestLog {
  id: string;
  ownerId: string;
  operationType: 'cv' | 'cover_letter' | 'academic' | 'assistant' | 'editor_action';
  provider: string;
  model: string;
  status: 'succeeded' | 'failed' | 'quota_blocked';
  estimatedCostFcfa: number;
  errorMessage: string;
  createdAt?: Timestamp;
}

export interface UploadedFileRecord {
  id: string;
  ownerId: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  sizeBytes: number;
  purpose: 'assistant' | 'cv_import' | 'comparison';
  createdAt?: Timestamp;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: Timestamp;
}

export interface Folder {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  color: FolderColor;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  folderId: string;
  title: string;
  category: DocumentCategory;
  templateId: string;
  language: Locale;
  status: DocumentStatus;
  contentHtml: string;
  plainText: string;
  wordCount: number;
  versionCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  ownerId: string;
  versionNumber: number;
  title: string;
  summary: string;
  contentHtml: string;
  createdAt?: Timestamp;
}

export interface AssistantSession {
  id: string;
  ownerId: string;
  title: string;
  sourceFileName: string;
  sourceFileType: string;
  sourceTextExcerpt: string;
  secondaryFileName: string;
  secondaryTextExcerpt: string;
  messageCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AssistantMessage {
  id: string;
  sessionId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  actionType: string;
  createdAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  type: 'document_created' | 'document_updated' | 'ai_generation' | 'folder_created' | 'export' | 'plan_request';
  title: string;
  category: string;
  documentId: string;
  createdAt?: Timestamp;
}

export interface SubscriptionRequest {
  id: string;
  ownerId: string;
  userEmail: string;
  requestedPlan: 'personal' | 'pro' | 'business' | 'student' | 'enterprise';
  billingCycle: 'monthly' | 'annual';
  paymentPreference: PaymentMethod;
  phone: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CvExperience {
  role: string;
  company: string;
  period: string;
  location: string;
  description: string;
}

export interface CvEducation {
  degree: string;
  institution: string;
  period: string;
  details: string;
}

export interface CvFormData {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  experiences: CvExperience[];
  education: CvEducation[];
  skills: string;
  languages: string;
  certifications: string;
  projects: string;
}

export const DEFAULT_PLANS: PlanConfig[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'Pour découvrir DOCUMIND AI et rédiger vos premiers documents.',
    priceMonthlyFcfa: 0,
    priceAnnualFcfa: 0,
    aiQuotaLimit: 25,
    docQuotaLimit: 20,
    features: [
      'Accès limité aux générateurs CV, lettres et académiques',
      '25 générations IA / mois',
      'Jusqu’à 20 documents enregistrés',
      'Modèles standards',
      'Aperçu et export texte / PDF basique',
    ],
    active: true,
  },
  {
    id: 'personal',
    name: 'Personal',
    audience: 'Idéal pour les étudiants, candidats et particuliers exigeants.',
    priceMonthlyFcfa: 2500,
    priceAnnualFcfa: 25000,
    aiQuotaLimit: 150,
    docQuotaLimit: 120,
    features: [
      '150 générations IA / mois',
      '120 documents enregistrés',
      'Modèles de CV et lettres premium',
      'Assistant documentaire complet (PDF / DOCX / TXT)',
      'Export serveur PDF & DOCX haute fidélité',
      'Historique des versions de documents',
    ],
    active: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    audience: 'Pour les professionnels, consultants, chercheurs et indépendants.',
    priceMonthlyFcfa: 5000,
    priceAnnualFcfa: 50000,
    aiQuotaLimit: 600,
    docQuotaLimit: 500,
    features: [
      '600 générations IA / mois',
      '500 documents enregistrés',
      'Accès complet à tous les outils IA',
      'Adaptation ciblée des CV aux offres d’emploi',
      'Édition avancée et comparaison de documents',
      'Organisation avancée par dossiers & exports prioritaires',
    ],
    highlighted: true,
    active: true,
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'Pour les équipes, cabinets, établissements et entreprises.',
    priceMonthlyFcfa: 12500,
    priceAnnualFcfa: 125000,
    aiQuotaLimit: 2500,
    docQuotaLimit: 5000,
    features: [
      '2 500 générations IA / mois',
      '5 000 documents enregistrés',
      'Gestion centralisée des documents et modèles',
      'Espace de travail adapté aux équipes',
      'Quotas étendus et support prioritaire',
      'Suivi de consommation et conformité organisationnelle',
    ],
    active: true,
  },
];

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  cv: 'CV professionnel',
  cover_letter: 'Lettre de motivation',
  academic: 'Document académique',
  professional: 'Document professionnel',
  note: 'Notes & synthèse',
};

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  draft: 'Brouillon',
  final: 'Finalisé',
  archived: 'Archivé',
};

export const PLAN_LABELS: Record<PlanId, string> = {
  free: 'Free',
  personal: 'Personal',
  student: 'Personal',
  pro: 'Pro',
  business: 'Business',
  enterprise: 'Business',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  user: 'Utilisateur',
  manager: 'Gestionnaire',
  admin: 'Administrateur',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'En attente',
  succeeded: 'Réussi',
  failed: 'Échoué',
  refunded: 'Remboursé',
  expired: 'Expiré',
  unconfigured: 'Passerelle à configurer',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  mtn_momo: 'MTN Mobile Money',
  orange_money: 'Orange Money',
  card: 'Carte bancaire',
};
