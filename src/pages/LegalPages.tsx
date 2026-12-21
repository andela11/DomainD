import { ArrowLeft, Shield } from 'lucide-react';
import { PublicFooter, PublicHeader } from '../components/PublicHeader.tsx';
import type { RouteKey } from '../types/documind.ts';

interface LegalPageProps {
  kind: 'privacy' | 'terms' | 'data_retention';
  onNavigate: (route: RouteKey) => void;
}

const LEGAL_CONTENT: Record<
  LegalPageProps['kind'],
  { title: string; updatedAt: string; intro: string; sections: Array<{ heading: string; body: string }> }
> = {
  privacy: {
    title: 'Politique de confidentialité',
    updatedAt: 'Dernière mise à jour : décembre 2026',
    intro:
      'DOCUMIND AI attache une importance primordiale à la protection des données personnelles et documentaires de ses utilisateurs au Cameroun et en Afrique francophone.',
    sections: [
      {
        heading: '1. Données collectées',
        body: 'Nous collectons uniquement les données nécessaires au fonctionnement du service : identité de base (nom, e-mail), informations de profil facultatives (profession, établissement, ville, téléphone), documents créés ou importés, historique d’activité et métadonnées techniques d’abonnement et de paiement.',
      },
      {
        heading: '2. Utilisation des données',
        body: 'Vos données servent exclusivement à authentifier votre compte, enregistrer et organiser vos documents, exécuter les demandes IA que vous déclenchez, appliquer vos quotas et assurer le support technique. DOCUMIND AI ne vend jamais vos données à des tiers.',
      },
      {
        heading: '3. Traitement par intelligence artificielle',
        body: 'Lorsqu’une action IA est lancée, le contenu strictement nécessaire est transmis de manière chiffrée au fournisseur IA côté serveur sans exposer vos clés ni vos identifiants. Les appels sont configurés sans conservation d’entraînement utilisateur lorsque l’option du fournisseur est disponible.',
      },
      {
        heading: '4. Sécurité et droits d’accès',
        body: 'L’accès à chaque collection est protégé par des règles d’autorisation par propriétaire et par rôle. Vous pouvez exporter l’intégralité de vos données au format JSON ou demander la suppression de vos documents et de votre compte depuis la page Profil.',
      },
    ],
  },
  terms: {
    title: 'Conditions générales d’utilisation (CGU)',
    updatedAt: 'Dernière mise à jour : décembre 2026',
    intro:
      'Les présentes conditions encadrent l’accès et l’utilisation de la plateforme DOCUMIND AI, éditée pour la création, l’édition, l’analyse et l’exportation de documents assistés par IA.',
    sections: [
      {
        heading: '1. Exactitude et responsabilité éditoriale',
        body: 'DOCUMIND AI assiste la rédaction sans jamais inventer volontairement de diplôme, d’expérience ou de référence bibliographique. Il appartient à l’utilisateur de relire, vérifier et valider chaque document (notamment CV, lettres et travaux académiques) avant soumission ou diffusion.',
      },
      {
        heading: '2. Offres, quotas et paiements',
        body: 'L’accès est proposé en quatre offres : Free (0 FCFA), Personal (2 500 FCFA/mois), Pro (5 000 FCFA/mois) et Business (12 500 FCFA/mois), sous réserve des tarifs en vigueur affichés dans l’application. Un abonnement payant n’est activé qu’après validation réelle du paiement par le prestataire agréé (MTN MoMo, Orange Money ou carte).',
      },
      {
        heading: '3. Usage acceptable',
        body: 'Sont interdits : le contournement des quotas ou contrôles de sécurité, le partage abusif d’identifiants, l’envoi de contenus illicites, malveillants ou portant atteinte aux droits de tiers.',
      },
      {
        heading: '4. Suspension et résiliation',
        body: 'L’administration se réserve le droit de suspendre un compte en cas de non-respect avéré des présentes CGU ou de tentative d’abus technique. L’utilisateur peut clôturer son espace à tout moment depuis son profil.',
      },
    ],
  },
  data_retention: {
    title: 'Politique de conservation des données',
    updatedAt: 'Dernière mise à jour : décembre 2026',
    intro:
      'Cette politique précise la durée pendant laquelle vos informations et fichiers sont conservés sur DOCUMIND AI.',
    sections: [
      {
        heading: '1. Documents, versions et dossiers',
        body: 'Vos documents, versions et dossiers sont conservés tant que votre compte demeure actif afin de vous garantir un accès continu à votre historique. Vous pouvez supprimer manuellement tout document ou dossier à tout moment.',
      },
      {
        heading: '2. Fichiers importés pour analyse',
        body: 'Les fichiers téléversés (PDF, DOCX, TXT) sont extraits en mémoire côté serveur pour répondre à votre demande immédiate. Seuls le texte nécessaire à votre session et les métadonnées techniques (nom, type, taille) sont enregistrés.',
      },
      {
        heading: '3. Journaux techniques, IA et audit',
        body: 'Les journaux de consommation IA et les journaux d’audit d’administration sont conservés à des fins de suivi des quotas, de sécurité et de conformité pendant une durée recommandée de 12 mois glissants.',
      },
      {
        heading: '4. Suppression de compte',
        body: 'Lorsque vous confirmez la suppression de votre compte depuis votre profil, vos documents, dossiers et activités sont immédiatement effacés et la demande de clôture est marquée pour purge complète des données d’authentification.',
      },
    ],
  },
};

export function LegalPages({ kind, onNavigate }: LegalPageProps) {
  const doc = LEGAL_CONTENT[kind];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <PublicHeader activeRoute={kind} onNavigate={onNavigate} />
      <main className="flex-1 max-w-4xl mx-auto px-6 py-12 sm:py-16 w-full">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-[#0A1128] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Retour à l’accueil
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="border-b border-slate-100 pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#2563EB] mb-2">
              <Shield className="w-3.5 h-3.5" /> Transparence &amp; protection des données
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0A1128]">
              {doc.title}
            </h1>
            <p className="text-xs text-slate-500 mt-1">{doc.updatedAt}</p>
            <p className="text-sm text-slate-600 mt-4 leading-relaxed">{doc.intro}</p>
          </div>

          <div className="space-y-6">
            {doc.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h2 className="font-display text-base font-bold text-[#0A1128]">
                  {section.heading}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{section.body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
