-- =====================================================================
-- DOCUMIND AI — Schéma de migration PostgreSQL de production
-- Couvre les 14 entités demandées avec index et contraintes FK strictes
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid VARCHAR(128) UNIQUE NOT NULL,
  email VARCHAR(200) UNIQUE NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'manager', 'admin')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  suspended BOOLEAN NOT NULL DEFAULT FALSE,
  deletion_requested BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name VARCHAR(120) NOT NULL,
  preferred_locale VARCHAR(5) NOT NULL DEFAULT 'fr' CHECK (preferred_locale IN ('fr', 'en')),
  profession VARCHAR(120),
  institution VARCHAR(160),
  city VARCHAR(100),
  phone VARCHAR(40),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS plans (
  id VARCHAR(32) PRIMARY KEY CHECK (id IN ('free', 'personal', 'pro', 'business')),
  name VARCHAR(80) NOT NULL,
  audience VARCHAR(160) NOT NULL DEFAULT '',
  price_monthly_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (price_monthly_fcfa >= 0),
  price_annual_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (price_annual_fcfa >= 0),
  ai_quota_limit INTEGER NOT NULL DEFAULT 25 CHECK (ai_quota_limit >= 0),
  doc_quota_limit INTEGER NOT NULL DEFAULT 20 CHECK (doc_quota_limit >= 0),
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id VARCHAR(32) NOT NULL REFERENCES plans(id),
  status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'pending', 'expired', 'cancelled')),
  billing_cycle VARCHAR(16) NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id, status);

CREATE TABLE IF NOT EXISTS usage_quotas (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  period_key CHAR(7) NOT NULL, -- YYYY-MM
  ai_used INTEGER NOT NULL DEFAULT 0 CHECK (ai_used >= 0),
  ai_limit INTEGER NOT NULL DEFAULT 25 CHECK (ai_limit >= 0),
  doc_count INTEGER NOT NULL DEFAULT 0 CHECK (doc_count >= 0),
  doc_limit INTEGER NOT NULL DEFAULT 20 CHECK (doc_limit >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  color VARCHAR(20) NOT NULL DEFAULT 'blue',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_folders_owner ON folders(owner_id);

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(32) NOT NULL CHECK (category IN ('cv', 'cover_letter', 'academic', 'professional', 'note')),
  template_id VARCHAR(60) NOT NULL DEFAULT 'modern',
  language VARCHAR(5) NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'en')),
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final', 'archived')),
  content_html TEXT NOT NULL DEFAULT '',
  plain_text TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  version_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_documents_owner_updated ON documents(owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(owner_id, category);

CREATE TABLE IF NOT EXISTS document_folders (
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  folder_id UUID NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (document_id, folder_id)
);

CREATE TABLE IF NOT EXISTS document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title VARCHAR(200) NOT NULL,
  summary VARCHAR(240) NOT NULL DEFAULT '',
  content_html TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_versions_doc ON document_versions(document_id, version_number DESC);

CREATE TABLE IF NOT EXISTS document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(120) NOT NULL,
  category VARCHAR(32) NOT NULL CHECK (category IN ('cv', 'cover_letter', 'academic', 'professional', 'note')),
  description VARCHAR(300) NOT NULL DEFAULT '',
  tier VARCHAR(32) NOT NULL REFERENCES plans(id) DEFAULT 'free',
  content_html TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  operation_type VARCHAR(32) NOT NULL CHECK (operation_type IN ('cv', 'cover_letter', 'academic', 'assistant', 'editor_action')),
  provider VARCHAR(40) NOT NULL,
  model VARCHAR(80) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('succeeded', 'failed', 'quota_blocked')),
  estimated_cost_fcfa NUMERIC(10, 2) NOT NULL DEFAULT 0,
  error_message VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_requests_user_date ON ai_requests(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS uploaded_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name VARCHAR(200) NOT NULL,
  file_type VARCHAR(10) NOT NULL CHECK (file_type IN ('pdf', 'docx', 'txt')),
  size_bytes INTEGER NOT NULL,
  purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('assistant', 'cv_import', 'comparison')),
  storage_key VARCHAR(400),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_owner ON uploaded_files(owner_id);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tx_ref VARCHAR(120) UNIQUE NOT NULL,
  provider VARCHAR(60) NOT NULL,
  method VARCHAR(20) NOT NULL CHECK (method IN ('mtn_momo', 'orange_money', 'card')),
  plan_id VARCHAR(32) NOT NULL REFERENCES plans(id),
  billing_cycle VARCHAR(16) NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  amount_fcfa INTEGER NOT NULL CHECK (amount_fcfa >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'XAF',
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded', 'expired')),
  phone VARCHAR(40) NOT NULL DEFAULT '',
  provider_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payments_user_status ON payments(user_id, status);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email VARCHAR(200) NOT NULL DEFAULT '',
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(128) NOT NULL DEFAULT '',
  details VARCHAR(400) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_date ON audit_logs(created_at DESC);

-- Seed des 4 offres officielles DOCUMIND AI
INSERT INTO plans (id, name, audience, price_monthly_fcfa, price_annual_fcfa, ai_quota_limit, doc_quota_limit, features)
VALUES
  ('free', 'Free', 'Découverte de la plateforme', 0, 0, 25, 20, '["Accès limité aux générateurs", "Modèles standards", "Export PDF & DOCX"]'::jsonb),
  ('personal', 'Personal', 'Étudiants & particuliers', 2500, 25000, 150, 120, '["Générations plus nombreuses", "Modèles premium", "Assistant documentaire", "Export PDF & DOCX", "Historique des versions"]'::jsonb),
  ('pro', 'Pro', 'Professionnels & chercheurs', 5000, 50000, 600, 500, '["Quotas supérieurs", "Accès complet aux outils IA", "Adaptation des CV aux offres", "Édition & gestion avancées"]'::jsonb),
  ('business', 'Business', 'Équipes, cabinets & universités', 12500, 125000, 2500, 5000, '["Plusieurs utilisateurs", "Espace de travail partagé", "Gestion centralisée", "Quotas équipe & collaboration"]'::jsonb)
ON CONFLICT (id) DO NOTHING;
