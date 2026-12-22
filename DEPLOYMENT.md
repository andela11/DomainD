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
| `APP_URL` | URL publique HTTPS de l'application. |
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
2. Renseignez les clés correspondantes dans les secrets serveur (`Settings > Secrets`).
3. Configurez l'URL de webhook HTTPS pointant vers :
   `https://<votre-domaine>/api/payments/webhook`
4. L'application vérifie systématiquement la signature HMAC (`crypto.timingSafeEqual`) et ne valide **jamais** un paiement sans confirmation réelle du prestataire.

Tant que ces variables sont vides, le module affiche explicitement : **« Passerelle de paiement en attente de configuration »** et enregistre uniquement les demandes de forfait en statut `pending`.

## 6. Migrations PostgreSQL (production externe)

Le schéma complet des 14 entités (`users`, `user_profiles`, `plans`, `subscriptions`, `usage_quotas`, `folders`, `documents`, `document_folders`, `document_versions`, `document_templates`, `ai_requests`, `uploaded_files`, `payments`, `audit_logs`) est prêt dans `/docs/postgres-schema.sql` :

```bash
psql -h "$PG_HOST" -U "$PG_USER" -d "$PG_DATABASE" -f docs/postgres-schema.sql
```

## 7. Déploiement, HTTPS, sauvegardes et journalisation

- **Frontend / Backend (hébergement unifié)** : Déploiement sur Cloud Run, Render, Fly.io ou VPS Nginx avec certificat TLS/HTTPS (Let's Encrypt).
- **Cloudflare Pages (frontend statique) + Backend Node.js séparé** :
  - Cloudflare Pages ne sert que les fichiers statiques (`dist/`) : l'importation locale des fichiers (PDF, DOCX, TXT, MD, CSV, JSON) fonctionne directement dans le navigateur, mais les routes `/api/ai/*`, `/api/export/*` et `/api/payments/*` nécessitent le serveur Node.js (`server.ts`).
  - Déployez le serveur Node.js (`npm run start`) sur Render, Railway, Fly.io ou Cloud Run, puis configurez `CORS_ORIGINS="https://votre-site.pages.dev,https://votre-domaine.com"` côté backend et `VITE_API_BASE_URL="https://votre-backend-api.com"` côté Cloudflare Pages avant de relancer le build frontend.
- **Domaine personnalisé** : Pointer un enregistrement `CNAME` / `A` vers l'hébergeur et ajouter le domaine aux domaines autorisés Firebase Authentication.
- **Sauvegardes** : Activer les exports quotidiens programmés Firestore (ou `pg_dump` chiffré quotidien vers S3/GCS avec rétention 30 jours).
- **Journalisation** : Les appels IA sont tracés dans `aiRequests`, les événements de sécurité et actions admin dans `auditLogs`.
- **Éléments nécessitant une configuration externe** :
  1. Activation du fournisseur *Email/Password* dans Firebase Authentication (si désiré en plus de Google).
  2. Compte marchand **CinetPay** ou **Flutterwave** pour activer les paiements temps réel MTN MoMo / Orange Money / Cartes.
  3. Passage optionnel vers un projet GCP/PostgreSQL géré par votre équipe pour activer les écritures IAM `firebase-admin` côté serveur sur la base de données et les webhooks automatisés.
