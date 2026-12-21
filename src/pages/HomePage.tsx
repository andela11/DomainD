import { ArrowRight, BookOpen, FileText, MessageSquareText, PenTool, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { RouteKey } from '../types/documind.ts';
import { PublicFooter, PublicHeader } from '../components/PublicHeader.tsx';

interface HomePageProps {
  onNavigate: (route: RouteKey) => void;
}

const HERO_IMG = '/src/assets/images/hero_documind_workspace_1797822202152.jpg';
const CV_IMG = '/src/assets/images/feature_cv_showcase_1797822203309.jpg';
const ACADEMIC_IMG = '/src/assets/images/feature_academic_research_1797822204716.jpg';
const ASSISTANT_IMG = '/src/assets/images/feature_ai_assistant_1797822203844.jpg';

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <PublicHeader activeRoute="home" onNavigate={onNavigate} />

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="bg-white border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#2563EB] mb-4">
                Plateforme documentaire · Cameroun &amp; Afrique francophone
              </p>
              <h1
                className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-[#0A1128] leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                Vos documents, plus intelligents.
              </h1>
              <p className="mt-6 text-base lg:text-lg text-slate-600 leading-relaxed max-w-xl">
                Rédigez des CV professionnels, des lettres de motivation ciblées, des rapports de stage et des mémoires structurés. Analysez vos fichiers PDF, Word ou TXT et exportez des documents prêts à envoyer.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {user ? 'Accéder au tableau de bord' : 'Commencer gratuitement'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onNavigate('features')}
                  className="px-5 py-3 text-sm font-medium text-[#0A1128] border border-slate-300 hover:border-slate-400 bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Découvrir les modules
                </button>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span>Export PDF &amp; Word (.docx)</span>
                <span aria-hidden="true">·</span>
                <span>Aucune donnée inventée</span>
                <span aria-hidden="true">·</span>
                <span>Historique des versions</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-gradient-to-br from-[#0A1128] via-[#111D3B] to-[#1D4ED8]">
                <img
                  src={HERO_IMG}
                  alt="Espace de travail documentaire moderne DOCUMIND AI"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Key Documents Overview Strip */}
        <section className="max-w-7xl mx-auto px-6 py-12 border-b border-slate-200/70">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="font-display text-2xl font-bold text-[#0A1128] tabular-nums">04</p>
              <p className="text-sm font-semibold text-[#0A1128] mt-1">Modules spécialisés</p>
              <p className="text-sm text-slate-600 mt-1">CV, lettres de motivation, académique et assistant documentaire.</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-[#0A1128] tabular-nums">PDF · DOCX · TXT</p>
              <p className="text-sm font-semibold text-[#0A1128] mt-1">Import et export réels</p>
              <p className="text-sm text-slate-600 mt-1">Analysez vos fichiers existants et téléchargez vos rendus finalisés.</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-[#0A1128] tabular-nums">100 %</p>
              <p className="text-sm font-semibold text-[#0A1128] mt-1">Validation humaine</p>
              <p className="text-sm text-slate-600 mt-1">Toute suggestion IA dans l’éditeur exige votre accord explicite.</p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-[#0A1128] tabular-nums">FR / EN</p>
              <p className="text-sm font-semibold text-[#0A1128] mt-1">Prêt pour l’Afrique francophone</p>
              <p className="text-sm text-slate-600 mt-1">Conçu en français avec une architecture prête pour le bilinguisme.</p>
            </div>
          </div>
        </section>

        {/* Core Modules — Asymmetric Showcase */}
        <section className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-14">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0A1128]" style={{ textWrap: 'balance' }}>
              Des outils conçus pour produire des documents fiables et structurés
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Chaque module applique des règles strictes de fidélité factuelle : aucun diplôme, aucune expérience et aucune référence bibliographique inventés.
            </p>
          </div>

          <div className="space-y-12">
            {/* Row 1: CV & Cover Letter */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#2563EB] mb-3">
                    <FileText className="w-4 h-4" />
                    <span>01. Candidatures &amp; carrière</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0A1128]">
                    Générateur intelligent de CV et lettres de motivation
                  </h3>
                  <p className="mt-3 text-slate-600 leading-relaxed">
                    Structurez votre parcours, corrigez les fautes, adaptez votre CV à une offre d’emploi précise et choisissez parmi quatre styles de lettres (Classique, Moderne, Concis, Très professionnel). Si un élément manque, la plateforme vous le signale au lieu d’inventer.
                  </p>
                </div>
                <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-700">
                  <button
                    onClick={() => onNavigate(user ? 'cv_generator' : 'register')}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    Ouvrir le générateur de CV
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onNavigate(user ? 'cover_letter' : 'register')}
                    className="inline-flex items-center gap-1.5 font-medium text-[#0A1128] hover:text-[#2563EB] cursor-pointer"
                  >
                    Rédiger une lettre
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px]">
                <img
                  src={CV_IMG}
                  alt="Mise en page épurée d'un CV professionnel"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            </div>

            {/* Row 2: Academic & Assistant */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[260px] order-2 lg:order-1">
                <img
                  src={ACADEMIC_IMG}
                  alt="Travaux académiques, mémoires et rapports de stage structurés"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between order-1 lg:order-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#6D28D9] mb-3">
                    <BookOpen className="w-4 h-4" />
                    <span>02. Étudiants, enseignants &amp; chercheurs</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0A1128]">
                    Rapports de stage, mémoires et travaux universitaires
                  </h3>
                  <p className="mt-3 text-slate-600 leading-relaxed">
                    Générez des plans détaillés, structurez vos chapitres, développez une section ou préparez une synthèse selon les normes APA ou ISO 690. Toute référence bibliographique nécessitant une vérification est explicitement signalée.
                  </p>
                </div>
                <div className="mt-8">
                  <button
                    onClick={() => onNavigate(user ? 'academic' : 'register')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] hover:text-[#5B21B6] cursor-pointer"
                  >
                    Accéder au module académique
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Row 3: Grounded Assistant (Midnight Navy spotlight) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#0A1128] rounded-xl overflow-hidden border border-slate-800">
              <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between text-white">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-blue-300 mb-3">
                    <MessageSquareText className="w-4 h-4" />
                    <span>03. Assistant documentaire IA</span>
                  </div>
                  <h3 className="font-display text-2xl lg:text-3xl font-bold">
                    Dialoguez avec vos fichiers PDF, Word et TXT en toute rigueur
                  </h3>
                  <p className="mt-4 text-slate-300 leading-relaxed">
                    Résumez un document long, comparez deux versions, extrayez des informations clés, détectez des incohérences ou transformez vos notes brutes en document structuré. Si une information est absente du fichier, l’assistant vous l’indique clairement.
                  </p>
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-6">
                  <button
                    onClick={() => onNavigate(user ? 'assistant' : 'register')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0A1128] bg-white hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    Essayer l’assistant
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-slate-400">
                    Comparaison de deux documents · Traduction FR/EN
                  </span>
                </div>
              </div>
              <div className="lg:col-span-5 min-h-[260px] bg-[#060B19]">
                <img
                  src={ASSISTANT_IMG}
                  alt="Architecture abstraite d'analyse documentaire intelligente"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Secondary Capabilities Row */}
        <section className="bg-white border-t border-slate-200/80 py-16">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-10">
            <div>
              <PenTool className="w-5 h-5 text-[#2563EB] mb-3" />
              <h3 className="font-display text-xl font-bold text-[#0A1128]">
                Éditeur documentaire riche avec sauvegarde automatique
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Modifiez directement vos titres, tableaux, listes et alignements. Profitez de l’annulation, de l’historique des versions et de sept actions IA à valider avant application.
              </p>
            </div>
            <div>
              <ShieldCheck className="w-5 h-5 text-[#0A1128] mb-3" />
              <h3 className="font-display text-xl font-bold text-[#0A1128]">
                Espace personnel cloisonné et sécurisé
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Chaque utilisateur accède uniquement à ses propres documents, dossiers, sessions d’analyse et journaux d’activité. Gestion des rôles, abonnements et quotas intégrée.
              </p>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
