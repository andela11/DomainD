# DOCUMIND AI — Spécification de Sécurité Firestore

## 1. Invariants de Données

1. **Isolation stricte des utilisateurs (PII)** : Un profil `/users/{userId}` contenant des données personnelles (e-mail, téléphone, ville, institution) n'est lisible que par son propriétaire (`request.auth.uid == userId`) ou un administrateur vérifié (`isAdmin()`).
2. **Intégrité des rôles et quotas** : À la création d'un profil, le rôle est obligatoirement `user`, le plan est `free`, et les quotas initiaux sont fixés (`aiUsedThisMonth == 0`, `aiQuotaLimit == 25`, `docQuotaLimit == 20`). Un utilisateur standard ne peut jamais modifier `role`, `plan`, `aiQuotaLimit` ou `docQuotaLimit`. Il peut uniquement incrémenter `aiUsedThisMonth` de `+1` dans la limite de `aiQuotaLimit`.
3. **Propriété des documents et dossiers** : Chaque `/folders/{id}`, `/documents/{id}`, `/assistantSessions/{id}`, `/activities/{id}` et `/subscriptionRequests/{id}` appartient de manière immuable à son `ownerId`. Aucune requête `list` ne peut retourner les enregistrements d'un autre utilisateur.
4. **Master Gate sur les sous-collections** : Les versions `/documents/{documentId}/versions/{versionId}` et les messages `/assistantSessions/{sessionId}/messages/{messageId}` vérifient l'existence et la propriété du document parent via `get()`.
5. **Champs immuables et horodatage serveur** : `ownerId`, `createdAt`, `uid`, `documentId`, `sessionId` sont immuables après création. `createdAt` (création) et `updatedAt` (création et mise à jour) doivent égaler `request.time`.
6. **Validation stricte des payloads** : Chaque écriture vérifie la liste exhaustive des clés autorisées (`hasOnly`), les types, et les bornes maximales de taille afin d'éviter les champs fantômes et les attaques par épuisement de ressources.

## 2. Les 12 Payloads Malveillants (« Dirty Dozen »)

1. **Auto-élévation admin** : `POST /users/{uid}` avec `{ role: "admin" }` → `PERMISSION_DENIED`.
2. **Augmentation de quota** : `PATCH /users/{uid}` avec `{ aiQuotaLimit: 99999 }` → `PERMISSION_DENIED`.
3. **Lecture PII d'un tiers** : `GET /users/{autreUid}` par un utilisateur standard → `PERMISSION_DENIED`.
4. **Champ fantôme (Shadow Update)** : `PATCH /documents/{id}` incluant `{ isAdminVerified: true }` → `PERMISSION_DENIED`.
5. **Usurpation d'ownerId à la création** : `POST /documents/{id}` avec `{ ownerId: "victimeUid" }` → `PERMISSION_DENIED`.
6. **Reassignment d'ownerId** : `PATCH /documents/{id}` modifiant `ownerId` → `PERMISSION_DENIED`.
7. **Empoisonnement d'ID** : `POST /documents/{1500_chars}` → `PERMISSION_DENIED` (`isValidId`).
8. **Sous-collection orpheline** : `POST /documents/inexistant/versions/v1` → `PERMISSION_DENIED` (Master Gate `exists`/`get`).
9. **Spoof e-mail admin non vérifié** : Requête avec `email: "andelacyrille11@gmail.com"` et `email_verified: false` → `PERMISSION_DENIED`.
10. **Scraping non filtré** : `LIST /documents` sans filtre `ownerId == uid` → `PERMISSION_DENIED`.
11. **Manipulation d'horodatage** : `POST /documents/{id}` avec `createdAt` antidaté → `PERMISSION_DENIED` (`request.time`).
12. **Approbation autonome d'abonnement** : `PATCH /subscriptionRequests/{id}` avec `{ status: "approved" }` par un utilisateur → `PERMISSION_DENIED`.
