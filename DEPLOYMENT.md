# DOCUMIND AI — Guide d'Installation, de Sécurité et de Déploiement

## 1. Prérequis et installation

- **Node.js 20+** et `npm`
- Un projet Firebase (Firestore + Authentication) ou un serveur PostgreSQL 15+ en production
- Une clé API pour le moteur IA (`GEMINI_API_KEY`)

```bash
npm install
```

## 2. Configuration des variables d'environnement

Copiez `.env.example` vers `.env` (ne jamais commiter `.env`) :

| Variable | Rôle |
| --- | --- |
| `GEMINI_API_KEY` | Clé serveur du fournisseur IA (jamais exposée côté navigateur). |
| `AI_PROVIDER` | Identifiant du fournisseur IA (`gemini` par défaut). |
| `AI_MODEL` | Modèle utilisé (`gemini-helium` par défaut). |
| `APP_URL` / `FRONTEND_URL` | URL publique HTTPS du frontend (utilisée pour CORS et la redirection après paiement). |
| `API_PUBLIC_URL` | URL publique HTTPS du backend API (utilisée pour les webhooks de paiement `notify_url`). |
| `CORS_ORIGINS` | Liste des origines frontend autorisées, séparées par des virgules. |
| `VITE_API_BASE_URL` | Variable build frontend (Cloudflare) pointant vers l'URL publique du backend (`https://...`, sans `/api`). |
| `SERVE_STATIC` | `false` sur un hébergement API seul (Render/Railway/Cloud Run) ; `true` en mode tout-en-un. |
| `PAYMENT_PROVIDER` | `cinetpay` ou `flutterwave` (laisser vide tant que le compte marchand n'est pas validé). |
| `CINETPAY_API_KEY`, `CINETPAY_SITE_ID`, `CINETPAY_SECRET_KEY` | Identifiants CinetPay (MTN MoMo & Orange Money Cameroun). |
| `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH` | Identifiants Flutterwave (Mobile Money & Cartes). |
| `PG_HOST`, `PG_PORT`, `PG_USER`, `PG_PASSWORD`, `PG_DATABASE` | Paramètres PostgreSQL en production. |

## 3. Lancement en développement et en production

```bash
# Développement (serveur Express + Vite middleware sur le port 3000)
npm run dev

# Build frontend production
npm run build

# Lancement production
NODE_ENV=production npm run start
```

## 4. Connexion du fournisseur IA

Toute la logique IA est centralisée côté serveur :
- `server/ai/provider.ts` : interface abstraite indépendante du fournisseur.
- `server/ai/geminiProvider.ts` : implémentation actuelle (`@google/genai`, Interactions API).
- `server/ai/prompts.ts` : prompts centralisés (intégrité factuelle CV, intégrité bibliographique académique, ancrage documentaire).
- `server/middleware/rateLimit.ts` : limitation de débit et garde anti-abus.

Pour changer de fournisseur IA, implémentez `AIProvider` dans un nouveau fichier et retournez-le dans `getAIProvider()`.

## 5. Configuration des paiements Cameroun (MTN MoMo, Orange Money, Cartes)

1. Ouvrez un compte marchand vérifié chez **CinetPay** ou **Flutterwave**.
2. Renseignez les clés correspondantes dans les secrets serveur (`Settings > Secrets` ou variables d'environnement Render/Railway/Cloud Run).
3. Configurez l'URL de webhook HTTPS pointant vers votre **backend** :
   `https://<votre-backend>/api/payments/webhook`
4. L'application vérifie systématiquement la signature (`crypto.timingSafeEqual`) et ne valide **jamais** un paiement sans confirmation réelle du prestataire.

Tant que ces variables sont vides, le module affiche explicitement : **« Passerelle de paiement en attente de configuration »** et enregistre uniquement les demandes de forfait en statut `pending`.

## 6. Migrations PostgreSQL (production externe)

Le schéma complet des 14 entités (`users`, `user_profiles`, `plans`, `subscriptions`, `usage_quotas`, `folders`, `documents`, `document_folders`, `document_versions`, `document_templates`, `ai_requests`, `uploaded_files`, `payments`, `audit_logs`) est prêt dans `/docs/postgres-schema.sql` :

```bash
psql -h "$PG_HOST" -U "$PG_USER" -d "$PG_DATABASE" -f docs/postgres-schema.sql
```

## 7. Déploiement du backend et connexion avec Cloudflare

Cloudflare Workers Static Assets héberge uniquement l'interface statique (`dist/`). Le backend Node.js (`server.ts`) doit être déployé sur l'une des plateformes suivantes (les fichiers `render.yaml`, `railway.json`, `Dockerfile` et `.dockerignore` sont déjà prêts) :

- **Option A — Render.com (plus simple, gratuit pour démarrer)** :
  1. Connectez votre dépôt GitHub dans Render → **New > Blueprint** (détecte automatiquement `render.yaml`).
  2. Renseignez les secrets : `GEMINI_API_KEY`, `APP_URL`, `CORS_ORIGINS`, `API_PUBLIC_URL`, `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`.
  3. Récupérez l'URL générée (ex. `https://documind-ai-api.onrender.com`).
- **Option B — Railway** :
  1. **New Project > Deploy from GitHub Repo** (détecte automatiquement `railway.json` et `Dockerfile`).
  2. Ajoutez les mêmes variables d'environnement puis générez un domaine public HTTPS.
- **Option C — Google Cloud Run** :
  1. Déployez directement depuis le dépôt GitHub avec le `Dockerfile` fourni (région recommandée : `europe-west1` ou `europe-west2`).
  2. Configurez les variables d'environnement / secrets (port `3000`, `SERVE_STATIC=false`).

### Relier le Frontend (Cloudflare) au Backend

1. **Côté Backend** : définissez :
   - `APP_URL="https://votre-domaine-frontend.com"` (ou votre URL `*.workers.dev`)
   - `CORS_ORIGINS="https://votre-domaine-frontend.com,https://votre-site.workers.dev"`
   - `API_PUBLIC_URL="https://votre-backend.onrender.com"`
2. **Côté Cloudflare (build du frontend)** : ajoutez la variable d'environnement de build :
   - `VITE_API_BASE_URL="https://votre-backend.onrender.com"` (sans slash final ni `/api`)
   - Relancez un déploiement Cloudflare pour que Vite injecte l'URL dans le bundle.
3. **Vérification rapide** : ouvrez `https://votre-backend.onrender.com/api/health` dans un navigateur — vous devez obtenir `{"ok":true,"service":"documind-api",...}`.
4. **Domaine personnalisé** : ajoutez le domaine frontend aux domaines autorisés dans Firebase Authentication.
5. **Sauvegardes & journalisation** : activez les exports quotidiens Firestore (ou `pg_dump` chiffré). Les appels IA sont tracés dans `aiRequests` et les événements admin dans `auditLogs`.

### Éléments nécessitant une configuration externe
1. Compte marchand **Flutterwave** (ou CinetPay) pour activer les paiements temps réel MTN MoMo / Orange Money / Cartes.
2. Compte de service Firebase (`FIREBASE_SERVICE_ACCOUNT_JSON` côté backend) pour activer les écritures sécurisées `firebase-admin` (activation automatique des abonnements via webhook et vérification serveur des quotas).
