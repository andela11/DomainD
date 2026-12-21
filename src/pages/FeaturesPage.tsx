import { ArrowRight, BookOpen, FileText, FolderKanban, MessageSquareText, PenTool, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { RouteKey } from '../types/documind.ts';
import { PublicFooter, PublicHeader } from '../components/PublicHeader.tsx';

export function FeaturesPage({ onNavigate }: { onNavigate: (route: RouteKey) => void }) {
  const { user } = useAuth();

  const modules = [
    {
      num: '01',
      icon: FileText,
      title: 'Générateur de CV professionnels',
      target: 'cv_generator' as RouteKey,
      description:
        'Renseignez vos informations, expériences, formations, compétences, langues, certifications et projets. Adaptez le CV à une offre d’emploi ou améliorez un CV importé sans jamais inventer de faits.',
      details: [
        '3 modèles professionnels prévisualisables en direct',
        'Alerte automatique sur les informations manquantes',
        'Exportation directe vers l’éditeur, PDF ou Word (.docx)',
      ],
    },
    {
      num: '02',
      icon: PenTool,
      title: 'Générateur de lettres de motivation',
      target: 'cover_letter' as RouteKey,
      description:
        'Produisez des lettres structurées et adaptées à chaque entreprise dans quatre registres éditoriaux : Classique, Moderne, Concis ou Très professionnel.',
      details: [
        'Personnalisation complète avant exportation',
        'Intégration de l’offre d’emploi et des motivations',
        'Enregistrement automatique dans votre bibliothèque',
      ],
    },
    {
      num: '03',
      icon: BookOpen,
      title: 'Module académique et recherche',
      target: 'academic' as RouteKey,
      description:
        'Conçu pour les étudiants, enseignants et chercheurs : exposés, rapports de stage, mémoires, projets tutorés, plans, propositions de recherche, résumés, synthèses et bibliographies.',
      details: [
        'Structuration en chapitres, sections et tableaux',
        'Signalement explicite des références à vérifier',
        'Respect des normes APA et ISO 690',
      ],
    },
    {
      num: '04',
      icon: MessageSquareText,
      title: 'Assistant documentaire conversationnel',
      target: 'assistant' as RouteKey,
      description:
        'Importez vos fichiers PDF, DOCX ou TXT pour résumer, poser des questions, extraire des données, corriger, reformuler, traduire, simplifier ou comparer deux documents.',
      details: [
        'Détection d’incohérences et transformation de notes',
        'Réponses strictement fondées sur le contenu fourni',
        'Historique des sessions conservé par utilisateur',
      ],
    },
    {
      num: '05',
      icon: FolderKanban,
      title: 'Éditeur riche et bibliothèque organisée',
      target: 'library' as RouteKey,
      description:
        'Modifiez vos documents avec mise en forme complète, tableaux, sauvegarde automatique et historique des versions. Classez vos fichiers par dossiers, catégories et dates.',
      details: [
        'Actions IA avec validation explicite avant application',
        'Recherche instantanée, duplication et renommage',
        'Exports PDF, Word (.docx), TXT et impression A4',
      ],
    },
    {
      num: '06',
      icon: Shield,
      title: 'Comptes, rôles et sécurité',
      target: 'profile' as RouteKey,
      description:
        'Authentification complète avec vérification d’e-mail, réinitialisation de mot de passe, connexion Google, suivi des quotas mensuels et isolation stricte des données.',
      details: [
        'Rôles Utilisateur, Gestionnaire et Administrateur',
        'Couche d’abstraction IA indépendante du fournisseur',
        'Interface française prête pour l’anglais',
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <PublicHeader activeRoute="features" onNavigate={onNavigate} />

      <main className="flex-1 max-w-7xl mx-auto px-6 py-16 w-full">
        <div className="max-w-3xl mb-14">
          <p className="text-sm font-medium text-[#2563EB] mb-3">Architecture fonctionnelle</p>
          <h1 className="font-display text-4xl font-bold tracking-tight text-[#0A1128]" style={{ textWrap: 'balance' }}>
            Tout ce qu’il faut pour rédiger, vérifier et gérer vos documents essentiels
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            Chaque fonctionnalité de DOCUMIND AI est connectée à un backend sécurisé et pensée pour rester simple d’accès, même pour les utilisateurs peu habitués aux logiciels complexes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.num}
                className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">{mod.num}.</span>
                    <Icon className="w-5 h-5 text-[#2563EB]" />
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#0A1128]">{mod.title}</h2>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{mod.description}</p>
                  <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                    {mod.details.map((item) => (
                      <li key={item} className="text-xs text-slate-700 flex items-start gap-2">
                        <span className="text-[#2563EB] mt-0.5">—</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  <button
                    onClick={() => onNavigate(user ? mod.target : 'register')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A1128] hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    {user ? 'Ouvrir ce module' : 'Créer un compte pour utiliser'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
