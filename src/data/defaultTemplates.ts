import type { DocumentTemplate } from '../types/documind.ts';

export type StarterTemplate = Omit<DocumentTemplate, 'createdAt' | 'updatedAt'> & {
  builtIn: true;
  subtitle: string;
  estimatedMinutes: number;
};

export const BUILT_IN_TEMPLATES: StarterTemplate[] = [
  // --- 1. CV & EMPLOI ---
  {
    id: 'tpl-cv-moderne',
    builtIn: true,
    title: 'CV professionnel moderne',
    subtitle: 'Structure claire orientée compétences & résultats',
    category: 'cv',
    tier: 'free',
    estimatedMinutes: 10,
    active: true,
    description: 'Idéal pour postuler dans les entreprises privées, banques, PME et startups au Cameroun et en Afrique francophone.',
    contentHtml: `<h1>[Prénom NOM]</h1>
<p><strong>[Intitulé du poste visé]</strong></p>
<p>[Ville, Pays] · [Téléphone : +237 6XX XXX XXX] · [E-mail professionnel] · [Lien LinkedIn facultatif]</p>
<hr/>
<h2>Profil professionnel</h2>
<p>[Résumez en 3 à 4 lignes votre spécialité, votre nombre d’années d’expérience et la valeur concrète que vous apportez à l’employeur.]</p>
<h2>Expériences professionnelles</h2>
<h3>[Intitulé du poste] — [Nom de l’entreprise]</h3>
<p><em>[Mois Année – Mois Année] · [Ville, Pays]</em></p>
<ul>
  <li>[Mission principale réalisée et impact mesurable si disponible]</li>
  <li>[Projet, outil ou responsabilité concrète]</li>
  <li>[Résultat obtenu ou amélioration constatée]</li>
</ul>
<h3>[Intitulé du poste précédent] — [Nom de l’entreprise]</h3>
<p><em>[Mois Année – Mois Année] · [Ville, Pays]</em></p>
<ul>
  <li>[Mission clé réalisée]</li>
  <li>[Contribution notable à l’équipe ou aux clients]</li>
</ul>
<h2>Formations &amp; diplômes</h2>
<h3>[Nom du diplôme — ex. Master / Licence / BTS] — [Établissement]</h3>
<p><em>[Année d’obtention] · [Ville] · [Spécialité / mention]</em></p>
<h2>Compétences clés</h2>
<ul>
  <li><strong>Techniques / métier :</strong> [Outils, logiciels, méthodes maîtrisés]</li>
  <li><strong>Transversales :</strong> [Gestion de projet, communication, travail d’équipe…]</li>
</ul>
<h2>Langues</h2>
<p>Français : [Niveau] · Anglais : [Niveau] · [Autre langue facultative]</p>
<h2>Certifications &amp; projets (facultatif)</h2>
<ul>
  <li>[Nom de la certification — Organisme, Année]</li>
</ul>`,
  },
  {
    id: 'tpl-cv-etudiant',
    builtIn: true,
    title: 'CV étudiant / jeune diplômé',
    subtitle: 'Met en avant stages, projets et formations',
    category: 'cv',
    tier: 'free',
    estimatedMinutes: 8,
    active: true,
    description: 'Parfait pour une première recherche d’emploi ou une demande de stage académique (LMD, BTS, écoles d’ingénieurs et de commerce).',
    contentHtml: `<h1>[Prénom NOM]</h1>
<p><strong>Étudiant(e) en [Filière / Niveau] — Recherche [stage / premier emploi]</strong></p>
<p>[Ville, Cameroun] · [+237 6XX XXX XXX] · [E-mail]</p>
<hr/>
<h2>Objectif professionnel</h2>
<p>[Précisez le domaine visé, la durée souhaitée du stage ou du contrat, et votre disponibilité.]</p>
<h2>Formations</h2>
<h3>[Diplôme en cours ou obtenu] — [Université / Grande École]</h3>
<p><em>[Année – Année] · [Ville]</em></p>
<ul>
  <li>Matières principales : [Liste des cours clés]</li>
  <li>Projet marquant : [Intitulé et résultat]</li>
</ul>
<h3>Baccalauréat [Série] — [Lycée / Collège]</h3>
<p><em>[Année] · [Mention si obtenue]</em></p>
<h2>Stages &amp; expériences</h2>
<h3>[Poste / Stagiaire] — [Entreprise / Organisation]</h3>
<p><em>[Durée / Période] · [Ville]</em></p>
<ul>
  <li>[Tâche concrète réalisée]</li>
  <li>[Compétence pratique développée]</li>
</ul>
<h2>Projets académiques &amp; associatifs</h2>
<ul>
  <li><strong>[Nom du projet] :</strong> [Description brève en 1–2 lignes]</li>
  <li><strong>[Engagement associatif / bénévolat] :</strong> [Rôle et activités]</li>
</ul>
<h2>Compétences &amp; langues</h2>
<ul>
  <li><strong>Informatique :</strong> [Word, Excel, PowerPoint, logiciels métier…]</li>
  <li><strong>Langues :</strong> Français ([Niveau]) · Anglais ([Niveau])</li>
</ul>`,
  },
  {
    id: 'tpl-cv-executif',
    builtIn: true,
    title: 'CV exécutif / cadre dirigeant',
    subtitle: 'Synthèse stratégique, gouvernance & KPI',
    category: 'cv',
    tier: 'personal',
    estimatedMinutes: 15,
    active: true,
    description: 'Conçu pour les managers, directeurs de département, consultants seniors et profils à forte responsabilité managériale.',
    contentHtml: `<h1>[Prénom NOM]</h1>
<p><strong>[Directeur / Responsable / Consultant Senior — Domaine]</strong></p>
<p>[Ville, Pays] · [+237 6XX XXX XXX] · [E-mail professionnel] · [LinkedIn]</p>
<hr/>
<h2>Synthèse de direction</h2>
<p>[Présentez votre positionnement stratégique, la taille des équipes ou budgets pilotés, et vos domaines d’excellence décisionnelle.]</p>
<h2>Domaines d’expertise</h2>
<table>
  <thead>
    <tr><th>Stratégie &amp; Pilotage</th><th>Opérations &amp; Performance</th><th>Gouvernance &amp; Équipes</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>[Ex. Planification stratégique, budget]</td>
      <td>[Ex. Optimisation de coûts, qualité]</td>
      <td>[Ex. Management d’équipes, relations institutionnelles]</td>
    </tr>
  </tbody>
</table>
<h2>Parcours de direction</h2>
<h3>[Titre du poste] — [Entreprise / Groupe]</h3>
<p><em>[Année – Présent] · [Ville, Pays]</em></p>
<ul>
  <li><strong>Périmètre :</strong> [Taille d’équipe, budget ou portefeuille géré]</li>
  <li><strong>Réalisation clé 1 :</strong> [Résultat vérifiable]</li>
  <li><strong>Réalisation clé 2 :</strong> [Transformation ou croissance pilotée]</li>
</ul>
<h2>Formation exécutive &amp; diplômes</h2>
<ul>
  <li><strong>[Diplôme / MBA / Master]</strong> — [Institution, Année]</li>
</ul>
<h2>Langues &amp; mandats</h2>
<p>Français ([Niveau]) · Anglais ([Niveau]) · [Mandats associatifs / conseils facultatifs]</p>`,
  },

  // --- 2. LETTRES & CANDIDATURES ---
  {
    id: 'tpl-lettre-motivation',
    builtIn: true,
    title: 'Lettre de motivation professionnelle',
    subtitle: 'Structure éprouvée Vous / Moi / Nous',
    category: 'cover_letter',
    tier: 'free',
    estimatedMinutes: 8,
    active: true,
    description: 'Un modèle équilibré, poli et convaincant pour accompagner votre CV lors d’une candidature spontanée ou sur offre d’emploi.',
    contentHtml: `<p><strong>[Prénom NOM]</strong><br/>[Ville, Cameroun]<br/>[Téléphone] · [E-mail]</p>
<p style="text-align:right"><strong>[Ville]</strong>, le [Date]</p>
<p><strong>À l’attention de [Madame / Monsieur le Directeur des Ressources Humaines]</strong><br/>[Nom de l’entreprise]<br/>[Adresse / Ville]</p>
<p><strong>Objet : Candidature au poste de [Intitulé exact du poste]</strong></p>
<p>Madame, Monsieur,</p>
<p>[Paragraphe 1 — Vous : Expliquez brièvement pourquoi cette entreprise et ce poste vous intéressent concrètement (activité, mission, réputation ou offre publiée).]</p>
<p>[Paragraphe 2 — Moi : Présentez votre formation, vos expériences pertinentes et 1 à 2 réalisations concrètes qui prouvent votre capacité à réussir dans ce rôle.]</p>
<p>[Paragraphe 3 — Nous : Montrez comment vos compétences et votre rigueur contribueront aux objectifs de l’équipe.]</p>
<p>Je reste à votre entière disposition pour un entretien afin de vous exposer plus en détail mes motivations et mon parcours.</p>
<p>Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.</p>
<p><strong>[Prénom NOM]</strong><br/><em>Pièce jointe : Curriculum Vitae</em></p>`,
  },
  {
    id: 'tpl-demande-stage',
    builtIn: true,
    title: 'Demande de stage académique / pro',
    subtitle: 'Adaptée aux entreprises, banques & administrations',
    category: 'cover_letter',
    tier: 'free',
    estimatedMinutes: 6,
    active: true,
    description: 'Modèle clair et respectueux des usages locaux pour obtenir un stage académique, d’observation ou de fin d’études.',
    contentHtml: `<p><strong>[Prénom NOM]</strong><br/>Étudiant(e) en [Niveau / Filière] — [Établissement]<br/>[Téléphone] · [E-mail]</p>
<p style="text-align:right"><strong>[Ville]</strong>, le [Date]</p>
<p><strong>À Monsieur / Madame le Directeur Général / DRH</strong><br/>[Nom de l’entreprise ou de l’institution]<br/>[Ville]</p>
<p><strong>Objet : Demande de stage [académique / de fin d’études / professionnel]</strong></p>
<p>Madame, Monsieur,</p>
<p>Actuellement inscrit(e) en [Niveau d’étude et filière] à [Nom de l’université ou école], je souhaite effectuer un stage d’une durée de [Durée, ex. 2 mois / 3 mois] au sein de votre organisation, à compter du [Date de début souhaitée].</p>
<p>Intéressé(e) par [Service ou domaine d’activité visé], j’aimerais mettre en pratique les connaissances acquises au cours de ma formation (notamment [2–3 matières ou outils clés]) et contribuer activement aux travaux de votre équipe.</p>
<p>Sérieux(se), motivé(e) et désireux(se) d’apprendre, je me tiens à votre disposition pour tout entretien ou information complémentaire.</p>
<p>Dans l’attente d’une suite favorable, je vous prie d’agréer, Madame, Monsieur, l’expression de ma très haute considération.</p>
<p><strong>[Prénom NOM]</strong><br/><em>Pièces jointes : CV, lettre de recommandation académique [si applicable]</em></p>`,
  },

  // --- 3. BUSINESS & ENTREPRISE ---
  {
    id: 'tpl-business-plan',
    builtIn: true,
    title: 'Business plan complet (FCFA)',
    subtitle: 'Pour création d’entreprise, banque ou investisseur',
    category: 'professional',
    tier: 'free',
    estimatedMinutes: 30,
    active: true,
    description: 'Trame professionnelle complète avec résumé exécutif, marché, stratégie commerciale, plan opérationnel et prévisions financières en FCFA.',
    contentHtml: `<h1>Business Plan — [Nom de l’entreprise / du projet]</h1>
<p><em>Porteur du projet : [Nom complet] · Ville / Pays : [Ex. Douala, Cameroun] · Date : [Mois Année]</em></p>
<hr/>
<h2>1. Résumé exécutif</h2>
<p>[Présentez en une demi-page l’activité, le problème résolu, la clientèle cible, l’avantage concurrentiel, le montant total à financer en FCFA et les résultats attendus sur 3 ans.]</p>
<table>
  <thead>
    <tr><th>Indicateur clé</th><th>Valeur estimée</th></tr>
  </thead>
  <tbody>
    <tr><td>Forme juridique envisagée</td><td>[Ex. SARL / ETS / SAS]</td></tr>
    <tr><td>Besoin de financement total</td><td>[À compléter — FCFA]</td></tr>
    <tr><td>Apport personnel</td><td>[À compléter — FCFA]</td></tr>
    <tr><td>Chiffre d’affaires visé (Année 1)</td><td>[À compléter — FCFA]</td></tr>
  </tbody>
</table>
<h2>2. Présentation du projet &amp; équipe fondatrice</h2>
<p><strong>Vision et mission :</strong> [Décrivez l’ambition à 3–5 ans.]</p>
<p><strong>Équipe dirigeante :</strong> [Noms, rôles clés et expériences réelles des fondateurs.]</p>
<h2>3. Problème, solution et offre</h2>
<ul>
  <li><strong>Problème identifié :</strong> [Quel besoin concret n’est pas ou mal couvert aujourd’hui ?]</li>
  <li><strong>Solution proposée :</strong> [Votre produit ou service, ses fonctionnalités essentielles.]</li>
  <li><strong>Proposition de valeur :</strong> [Ce qui vous distingue clairement des alternatives.]</li>
</ul>
<h2>4. Étude de marché &amp; concurrence</h2>
<ul>
  <li><strong>Clientèle cible :</strong> [Segments, profils, pouvoir d’achat, zone géographique.]</li>
  <li><strong>Concurrents directs et indirects :</strong> [Forces, faiblesses, prix pratiqués.]</li>
  <li><strong>Avantage compétitif :</strong> [Prix, qualité, distribution, proximité, rapidité…]</li>
</ul>
<h2>5. Stratégie marketing &amp; commerciale</h2>
<ul>
  <li><strong>Politique de prix (FCFA) :</strong> [Grille tarifaire et modes de paiement : Mobile Money, virement, espèces.]</li>
  <li><strong>Canaux d’acquisition :</strong> [Réseaux sociaux, prospection terrain, partenariats, bouche-à-oreille.]</li>
  <li><strong>Objectifs commerciaux :</strong> [Nombre de clients visés à 6 mois, 12 mois, 24 mois.]</li>
</ul>
<h2>6. Plan opérationnel &amp; organisation</h2>
<p>[Localisation, équipements nécessaires, fournisseurs principaux, effectif prévu et processus de livraison.]</p>
<h2>7. Prévisions financières simplifiées (FCFA)</h2>
<table>
  <thead>
    <tr><th>Poste</th><th>Année 1</th><th>Année 2</th><th>Année 3</th></tr>
  </thead>
  <tbody>
    <tr><td>Chiffre d’affaires prévisionnel</td><td>[À compléter]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
    <tr><td>Charges d’exploitation</td><td>[À compléter]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
    <tr><td>Résultat net estimé</td><td>[À compléter]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
  </tbody>
</table>
<h2>8. Plan de financement initial</h2>
<table>
  <thead>
    <tr><th>Besoins d’investissement</th><th>Montant (FCFA)</th><th>Ressources</th><th>Montant (FCFA)</th></tr>
  </thead>
  <tbody>
    <tr><td>Équipements / matériel</td><td>[À compléter]</td><td>Apport personnel</td><td>[À compléter]</td></tr>
    <tr><td>Stock initial / aménagement</td><td>[À compléter]</td><td>Emprunt bancaire</td><td>[À compléter]</td></tr>
    <tr><td>Fonds de roulement (3 mois)</td><td>[À compléter]</td><td>Subvention / associés</td><td>[À compléter]</td></tr>
  </tbody>
</table>
<h2>9. Risques principaux &amp; mesures d’atténuation</h2>
<ul>
  <li><strong>[Risque 1 — ex. retard de paiement] :</strong> [Mesure : acompte de 40 à 50 % à la commande.]</li>
  <li><strong>[Risque 2 — ex. approvisionnement] :</strong> [Mesure : diversification des fournisseurs.]</li>
</ul>`,
  },
  {
    id: 'tpl-facture-devis',
    builtIn: true,
    title: 'Facture / devis commercial (FCFA)',
    subtitle: 'Tableau chiffré, TVA 19,25 % & modalités locales',
    category: 'professional',
    tier: 'free',
    estimatedMinutes: 5,
    active: true,
    description: 'Modèle propre prêt à exporter en PDF pour facturer vos prestations ou envoyer un devis professionnel au Cameroun.',
    contentHtml: `<h1>FACTURE / DEVIS N° [2026-001]</h1>
<p><strong>Date d’émission :</strong> [JJ/MM/AAAA] · <strong>Échéance / validité :</strong> [JJ/MM/AAAA]</p>
<table>
  <thead>
    <tr><th>Émetteur</th><th>Client</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>[Nom de votre entreprise]</strong><br/>[Adresse, Ville, Cameroun]<br/>NIU : [À compléter] · RCCM : [À compléter]<br/>Tél. : [+237 6XX XXX XXX]</td>
      <td><strong>[Nom du client / entreprise]</strong><br/>[Adresse, Ville]<br/>NIU / Contact : [À compléter]<br/>Tél. : [À compléter]</td>
    </tr>
  </tbody>
</table>
<h2>Détail des prestations ou produits</h2>
<table>
  <thead>
    <tr><th>Désignation</th><th>Qté</th><th>Prix unitaire (FCFA)</th><th>Total HT (FCFA)</th></tr>
  </thead>
  <tbody>
    <tr><td>[Description prestation / article 1]</td><td>[1]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
    <tr><td>[Description prestation / article 2]</td><td>[1]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
    <tr><td>[Description prestation / article 3]</td><td>[1]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
  </tbody>
</table>
<h2>Récapitulatif financier</h2>
<table>
  <thead>
    <tr><th>Libellé</th><th>Montant (FCFA)</th></tr>
  </thead>
  <tbody>
    <tr><td>Total Hors Taxe (HT)</td><td>[À compléter]</td></tr>
    <tr><td>TVA (19,25 % — ou 0 % si régime non assujetti)</td><td>[À compléter]</td></tr>
    <tr><td><strong>NET À PAYER TTC</strong></td><td><strong>[À compléter]</strong></td></tr>
  </tbody>
</table>
<p><em>Arrêtée la présente facture / le présent devis à la somme de : [Montant en toutes lettres] francs CFA.</em></p>
<h2>Modalités de règlement</h2>
<ul>
  <li><strong>MTN Mobile Money / Orange Money :</strong> [Numéro marchand / compte]</li>
  <li><strong>Virement bancaire :</strong> [Banque · Titulaire · RIB / IBAN]</li>
  <li><strong>Conditions :</strong> [Ex. acompte 50 % à la commande, solde à la livraison]</li>
</ul>`,
  },
  {
    id: 'tpl-contrat-prestation',
    builtIn: true,
    title: 'Contrat de prestation de services',
    subtitle: 'Clauses clés, livrables, paiement & confidentialité',
    category: 'professional',
    tier: 'pro',
    estimatedMinutes: 15,
    active: true,
    description: 'Base contractuelle claire entre prestataire indépendant ou agence et client. Pensez à faire valider la version finale par un juriste.',
    contentHtml: `<h1>Contrat de prestation de services</h1>
<p><em>À faire relire et valider par un conseil juridique qualifié avant signature définitive.</em></p>
<h2>Entre les soussignés</h2>
<p><strong>Le Client :</strong> [Raison sociale], représentée par [Nom et fonction], sise à [Adresse, Ville], NIU [À compléter].</p>
<p><strong>Le Prestataire :</strong> [Raison sociale ou Nom complet], représenté(e) par [Nom], sis(e) à [Adresse, Ville], NIU [À compléter].</p>
<h2>Article 1 — Objet du contrat</h2>
<p>Le présent contrat a pour objet la réalisation par le Prestataire de la mission suivante : [Décrire précisément la prestation attendue].</p>
<h2>Article 2 — Livrables et calendrier</h2>
<ul>
  <li><strong>Livrable 1 :</strong> [Description] — Échéance : [Date]</li>
  <li><strong>Livrable 2 :</strong> [Description] — Échéance : [Date]</li>
</ul>
<h2>Article 3 — Durée</h2>
<p>Le contrat prend effet le [Date de début] pour une durée de [Durée / jusqu’à validation finale des livrables].</p>
<h2>Article 4 — Rémunération et modalités de paiement</h2>
<p>Le montant global de la prestation est fixé à <strong>[Montant en chiffres et lettres] FCFA</strong> [HT / TTC], payable selon l’échéancier suivant :</p>
<ul>
  <li>[Ex. 40 % à la signature du contrat]</li>
  <li>[Ex. 60 % à la livraison et validation des travaux]</li>
</ul>
<h2>Article 5 — Confidentialité</h2>
<p>Chaque partie s’engage à préserver la confidentialité des informations techniques, commerciales ou financières échangées dans le cadre de cette mission.</p>
<h2>Article 6 — Propriété intellectuelle</h2>
<p>[Préciser les droits cédés au Client après paiement intégral du prix convenu.]</p>
<h2>Article 7 — Résiliation &amp; litiges</h2>
<p>En cas de manquement grave non corrigé sous [15] jours après mise en demeure écrite, le contrat pourra être résilié. À défaut de règlement amiable, tout litige relèvera des juridictions compétentes de [Ville, Pays].</p>
<p>Fait à [Ville], le [Date], en deux (2) exemplaires originaux.</p>
<table>
  <thead>
    <tr><th>Pour le Client</th><th>Pour le Prestataire</th></tr>
  </thead>
  <tbody>
    <tr><td><br/>Signature &amp; cachet :<br/><br/></td><td><br/>Signature &amp; cachet :<br/><br/></td></tr>
  </tbody>
</table>`,
  },
  {
    id: 'tpl-offre-technique',
    builtIn: true,
    title: 'Offre technique & financière',
    subtitle: 'Pour appels d’offres, ONG et marchés publics/privés',
    category: 'professional',
    tier: 'pro',
    estimatedMinutes: 25,
    active: true,
    description: 'Structure complète de réponse à un appel d’offres ou une consultation restreinte : méthodologie, planning, équipe et budget.',
    contentHtml: `<h1>Offre technique et financière</h1>
<p><strong>Référence de la consultation :</strong> [N° / Intitulé de l’appel d’offres]<br/><strong>Soumissionnaire :</strong> [Nom de votre entreprise] · <strong>Date :</strong> [Date]</p>
<hr/>
<h2>1. Lettre de soumission</h2>
<p>[Rappelez la référence du dossier, votre compréhension globale de la mission et votre engagement à exécuter le marché selon les conditions demandées.]</p>
<h2>2. Compréhension du besoin et objectifs</h2>
<p>[Reformulez les enjeux du commanditaire, le contexte et les résultats attendus.]</p>
<h2>3. Méthodologie d’intervention</h2>
<ol>
  <li><strong>Phase 1 — Cadrage et diagnostic :</strong> [Activités et livrables.]</li>
  <li><strong>Phase 2 — Conception / réalisation :</strong> [Activités et livrables.]</li>
  <li><strong>Phase 3 — Validation et transfert :</strong> [Formation, documentation, suivi.]</li>
</ol>
<h2>4. Chronogramme d’exécution</h2>
<table>
  <thead>
    <tr><th>Étape</th><th>Livrable</th><th>Durée / Semaines</th></tr>
  </thead>
  <tbody>
    <tr><td>Phase 1</td><td>[Rapport de cadrage]</td><td>[S1 – S2]</td></tr>
    <tr><td>Phase 2</td><td>[Réalisation principale]</td><td>[S3 – S6]</td></tr>
    <tr><td>Phase 3</td><td>[Validation &amp; rapport final]</td><td>[S7 – S8]</td></tr>
  </tbody>
</table>
<h2>5. Équipe mobilisée</h2>
<ul>
  <li><strong>[Nom — Chef de mission] :</strong> [Expérience réelle pertinente]</li>
  <li><strong>[Nom — Expert métier] :</strong> [Rôle précis sur la mission]</li>
</ul>
<h2>6. Proposition financière synthétique (FCFA)</h2>
<table>
  <thead>
    <tr><th>Rubrique</th><th>Unité / Qté</th><th>Montant HT (FCFA)</th></tr>
  </thead>
  <tbody>
    <tr><td>Honoraires d’équipe</td><td>[À compléter]</td><td>[À compléter]</td></tr>
    <tr><td>Frais logistiques / déplacements</td><td>[À compléter]</td><td>[À compléter]</td></tr>
    <tr><td><strong>Total HT</strong></td><td>—</td><td><strong>[À compléter]</strong></td></tr>
    <tr><td><strong>Total TTC</strong></td><td>—</td><td><strong>[À compléter]</strong></td></tr>
  </tbody>
</table>`,
  },
  {
    id: 'tpl-pv-reunion',
    builtIn: true,
    title: 'Compte rendu / PV de réunion',
    subtitle: 'Décisions prises & tableau d’actions responsables',
    category: 'professional',
    tier: 'free',
    estimatedMinutes: 6,
    active: true,
    description: 'Structurer rapidement une réunion d’équipe, un comité de projet ou une assemblée avec suivi clair des responsabilités.',
    contentHtml: `<h1>Compte rendu de réunion</h1>
<table>
  <thead>
    <tr><th>Informations clés</th><th>Détails</th></tr>
  </thead>
  <tbody>
    <tr><td>Objet de la réunion</td><td>[À compléter]</td></tr>
    <tr><td>Date &amp; heure</td><td>[JJ/MM/AAAA — HH:MM à HH:MM]</td></tr>
    <tr><td>Lieu / lien visio</td><td>[À compléter]</td></tr>
    <tr><td>Présents</td><td>[Noms et fonctions]</td></tr>
    <tr><td>Absents excusés</td><td>[Noms]</td></tr>
  </tbody>
</table>
<h2>Ordre du jour</h2>
<ol>
  <li>[Point 1]</li>
  <li>[Point 2]</li>
  <li>[Point 3]</li>
</ol>
<h2>Synthèse des échanges</h2>
<p><strong>[Point 1] :</strong> [Résumé factuel des arguments et constats.]</p>
<p><strong>[Point 2] :</strong> [Résumé factuel des arguments et constats.]</p>
<h2>Décisions actées</h2>
<ul>
  <li>[Décision 1 validée]</li>
  <li>[Décision 2 validée]</li>
</ul>
<h2>Plan d’action &amp; suivi</h2>
<table>
  <thead>
    <tr><th>Action à mener</th><th>Responsable</th><th>Échéance</th><th>Statut</th></tr>
  </thead>
  <tbody>
    <tr><td>[Action 1]</td><td>[Nom]</td><td>[Date]</td><td>À faire</td></tr>
    <tr><td>[Action 2]</td><td>[Nom]</td><td>[Date]</td><td>À faire</td></tr>
  </tbody>
</table>
<p><em>Prochaine réunion prévue le : [Date et heure]</em></p>`,
  },
  {
    id: 'tpl-demande-financement',
    builtIn: true,
    title: 'Demande de financement / subvention',
    subtitle: 'Dossier clair pour banques, ONG & bailleurs',
    category: 'professional',
    tier: 'personal',
    estimatedMinutes: 15,
    active: true,
    description: 'Présentez de façon crédible un projet entrepreneurial, agricole, associatif ou communautaire à des partenaires financiers.',
    contentHtml: `<h1>Demande de financement — [Nom du projet]</h1>
<p><strong>Porteur / Organisation :</strong> [Nom] · <strong>Localisation :</strong> [Ville / Région] · <strong>Date :</strong> [Date]</p>
<hr/>
<h2>1. Objet de la demande</h2>
<p>Nous sollicitons un accompagnement financier d’un montant de <strong>[Montant en FCFA]</strong> afin de [but principal du financement : lancement, extension, équipement, formation…].</p>
<h2>2. Contexte et justification</h2>
<p>[Décrivez le besoin économique ou social constaté sur le terrain et pourquoi votre solution est nécessaire.]</p>
<h2>3. Objectifs mesurables</h2>
<ul>
  <li>[Objectif 1 — ex. nombre de bénéficiaires ou de clients visés]</li>
  <li>[Objectif 2 — ex. emplois créés ou production prévue]</li>
</ul>
<h2>4. Budget synthétique (FCFA)</h2>
<table>
  <thead>
    <tr><th>Poste de dépense</th><th>Montant (FCFA)</th><th>Source de financement</th></tr>
  </thead>
  <tbody>
    <tr><td>[Investissement principal]</td><td>[À compléter]</td><td>[Apport / Bailleur]</td></tr>
    <tr><td>[Fonctionnement initial]</td><td>[À compléter]</td><td>[Apport / Bailleur]</td></tr>
    <tr><td><strong>Total du projet</strong></td><td><strong>[À compléter]</strong></td><td>—</td></tr>
  </tbody>
</table>
<h2>5. Impact attendu &amp; pérennité</h2>
<p>[Expliquez comment le projet générera des revenus durables ou un impact pérenne après le financement.]</p>
<p><em>Contact : [Prénom NOM] · [Téléphone] · [E-mail]</em></p>`,
  },

  // --- 4. ACADÉMIQUE ---
  {
    id: 'tpl-rapport-stage',
    builtIn: true,
    title: 'Rapport de stage (Licence / Master / BTS)',
    subtitle: 'Plan académique complet conforme aux jurys',
    category: 'academic',
    tier: 'free',
    estimatedMinutes: 25,
    active: true,
    description: 'Canevas structuré pour rédiger un rapport de stage clair et convaincant, de la page de garde jusqu’aux recommandations.',
    contentHtml: `<h1>Rapport de stage : [Titre / thème principal]</h1>
<p><strong>Établissement :</strong> [Université / École] · <strong>Filière &amp; niveau :</strong> [Ex. Licence 3 / BTS]<br/><strong>Présenté par :</strong> [Prénom NOM] · <strong>Période du stage :</strong> [Du … au …]<br/><strong>Entreprise d’accueil :</strong> [Nom de l’entreprise] · <strong>Encadreurs :</strong> [Académique / Professionnel]</p>
<hr/>
<h2>Remerciements &amp; résumé</h2>
<p>[Exprimez brièvement votre reconnaissance envers vos encadreurs, l’entreprise et votre famille. Ajoutez un résumé de 8 à 10 lignes.]</p>
<h2>Introduction générale</h2>
<p>[Présentez le contexte de votre formation, les objectifs du stage, la problématique abordée et l’annonce du plan.]</p>
<h2>Chapitre 1 : Présentation de l’entreprise d’accueil</h2>
<ul>
  <li><strong>Historique et statut juridique :</strong> [À compléter]</li>
  <li><strong>Activités et missions :</strong> [À compléter]</li>
  <li><strong>Organisation interne / service d’accueil :</strong> [À compléter]</li>
</ul>
<h2>Chapitre 2 : Déroulement du stage et missions réalisées</h2>
<ul>
  <li><strong>Tâche 1 :</strong> [Description, outils utilisés et résultats obtenus]</li>
  <li><strong>Tâche 2 :</strong> [Description, méthode appliquée]</li>
  <li><strong>Apports techniques et humains :</strong> [Compétences acquises]</li>
</ul>
<h2>Chapitre 3 : Analyse critique et recommandations</h2>
<table>
  <thead>
    <tr><th>Difficulté ou constat observé</th><th>Recommandation proposée</th></tr>
  </thead>
  <tbody>
    <tr><td>[Constat 1]</td><td>[Solution réaliste et argumentée]</td></tr>
    <tr><td>[Constat 2]</td><td>[Solution réaliste et argumentée]</td></tr>
  </tbody>
</table>
<h2>Conclusion générale</h2>
<p>[Faites le bilan des objectifs atteints, de l’apport professionnel du stage et ouvrez sur vos perspectives académiques ou de carrière.]</p>`,
  },
  {
    id: 'tpl-memoire-lmd',
    builtIn: true,
    title: 'Mémoire universitaire (structure LMD)',
    subtitle: 'Problématique, méthodologie, résultats & bibliographie',
    category: 'academic',
    tier: 'personal',
    estimatedMinutes: 35,
    active: true,
    description: 'Architecture complète de mémoire de Licence, Master ou recherche. Inclut les repères méthodologiques et rappels [À VÉRIFIER].',
    contentHtml: `<h1>Mémoire de fin d’études : [Titre complet]</h1>
<p><strong>Université / Faculté :</strong> [À compléter] · <strong>Année académique :</strong> [20XX–20XX]<br/><strong>Auteur :</strong> [Prénom NOM] · <strong>Directeur de mémoire :</strong> [Titre &amp; Nom]</p>
<hr/>
<h2>Introduction générale</h2>
<ul>
  <li><strong>Contexte et justification du sujet :</strong> [À compléter]</li>
  <li><strong>Problématique :</strong> [Question centrale de recherche]</li>
  <li><strong>Objectifs (général et spécifiques) :</strong> [À compléter]</li>
  <li><strong>Hypothèses de recherche :</strong> [À compléter]</li>
  <li><strong>Annonce du plan :</strong> [Présentation des chapitres]</li>
</ul>
<h2>Chapitre 1 : Cadre théorique et revue de littérature</h2>
<p>[Définitions conceptuelles et synthèse des auteurs réellement consultés. Indiquez toujours les sources exactes.]</p>
<h2>Chapitre 2 : Cadre méthodologique</h2>
<ul>
  <li><strong>Zone et population d’étude :</strong> [À compléter]</li>
  <li><strong>Méthode &amp; échantillonnage :</strong> [Enquête, entretiens, analyse documentaire…]</li>
  <li><strong>Outils de collecte et limites :</strong> [Questionnaire, logiciel utilisé, biais potentiels]</li>
</ul>
<h2>Chapitre 3 : Présentation et analyse des résultats</h2>
<p><em>[Insérez uniquement vos données réelles d’enquête ou observations — ne jamais inventer de statistiques.]</em></p>
<table>
  <thead>
    <tr><th>Indicateur / Variable</th><th>Résultat observé</th><th>Interprétation</th></tr>
  </thead>
  <tbody>
    <tr><td>[Variable 1]</td><td>[À compléter]</td><td>[À compléter]</td></tr>
  </tbody>
</table>
<h2>Chapitre 4 : Discussion et recommandations</h2>
<p>[Comparez vos résultats aux hypothèses initiales et proposez des recommandations concrètes.]</p>
<h2>Conclusion générale</h2>
<p>[Synthèse des réponses à la problématique, limites de l’étude et pistes de recherche futures.]</p>
<h2>Bibliographie (norme APA / ISO 690)</h2>
<ul>
  <li>[Nom, P. (Année). Titre exact de l’ouvrage ou article. Éditeur / Revue. — À VÉRIFIER]</li>
</ul>`,
  },

  // --- 5. PRODUCTIVITÉ & NOTES ---
  {
    id: 'tpl-plan-action-90j',
    builtIn: true,
    title: 'Plan d’action 90 jours (OKR)',
    subtitle: 'Feuille de route trimestrielle avec indicateurs',
    category: 'note',
    tier: 'free',
    estimatedMinutes: 10,
    active: true,
    description: 'Organisez les priorités d’une entreprise, d’une équipe ou d’un projet personnel sur 3 mois avec objectifs mesurables.',
    contentHtml: `<h1>Plan d’action 90 jours — [Nom du projet / équipe]</h1>
<p><strong>Période :</strong> [Du … au …] · <strong>Responsable :</strong> [Nom]</p>
<hr/>
<h2>Objectif principal du trimestre</h2>
<p>[Formulez en 1–2 phrases le résultat majeur attendu à J+90.]</p>
<h2>Jalons &amp; livrables par mois</h2>
<table>
  <thead>
    <tr><th>Période</th><th>Priorités clés</th><th>Indicateur de réussite</th><th>Statut</th></tr>
  </thead>
  <tbody>
    <tr><td>Jours 1 – 30</td><td>[Diagnostic, fondations, lancement]</td><td>[KPI mesurable]</td><td>À démarrer</td></tr>
    <tr><td>Jours 31 – 60</td><td>[Déploiement, prospection, itérations]</td><td>[KPI mesurable]</td><td>Planifié</td></tr>
    <tr><td>Jours 61 – 90</td><td>[Optimisation, bilan, passage à l’échelle]</td><td>[KPI mesurable]</td><td>Planifié</td></tr>
  </tbody>
</table>
<h2>Ressources nécessaires &amp; obstacles anticipés</h2>
<ul>
  <li><strong>Ressources / budget :</strong> [À compléter]</li>
  <li><strong>Principaux risques :</strong> [À compléter]</li>
</ul>`,
  },
];
