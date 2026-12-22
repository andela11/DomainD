import {
  ArrowRight,
  BookOpen,
  FilePlus2,
  FileText,
  LayoutTemplate,
  Loader2,
  MessageSquareText,
  PenTool,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { listActivities, listDocuments } from '../lib/firestoreService.ts';
import {
  CATEGORY_LABELS,
  PLAN_LABELS,
  STATUS_LABELS,
  type ActivityLog,
  type DocumentRecord,
  type RouteKey,
} from '../types/documind.ts';

interface DashboardPageProps {
  onNavigate: (route: RouteKey) => void;
  onOpenEditor: (documentId: string) => void;
  onOpenDetail: (documentId: string) => void;
  onCreateBlankDoc: () => void;
}

export function DashboardPage({ onNavigate, onOpenEditor, onOpenDetail, onCreateBlankDoc }: DashboardPageProps) {
  const { user, profile, isUnlimited } = useAuth();
  const [recentDocs, setRecentDocs] = useState<DocumentRecord[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([listDocuments(user.uid, 8), listActivities(user.uid, 10)])
      .then(([docs, acts]) => {
        if (!cancelled) {
          setRecentDocs(docs);
          setActivities(acts);
        }
      })
      .catch((err) => console.error('Dashboard load error:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const firstName = (profile?.displayName || user?.displayName || 'Utilisateur').split(' ')[0];
  const quotaRemaining = Math.max(0, (profile?.aiQuotaLimit ?? 25) - (profile?.aiUsedThisMonth ?? 0));

  return (
    <div className="space-y-8">
      {/* Welcome Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A1128]">
            Bonjour, {firstName}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Retrouvez vos documents récents, vos quotas IA et vos générateurs en un clic.
          </p>
        </div>
        <button
          onClick={onCreateBlankDoc}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          Nouveau document
        </button>
      </div>

      {/* KPI Strip — clean flat hairline divider grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Documents enregistrés</p>
          <p className="font-display text-2xl font-bold text-[#0A1128] tabular-nums mt-1">
            {loading ? '—' : recentDocs.length}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            Limite : {isUnlimited ? 'Illimité' : (profile?.docQuotaLimit ?? 20)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Quotas IA restants</p>
          <p className="font-display text-2xl font-bold text-[#2563EB] tabular-nums mt-1">
            {isUnlimited ? 'Illimité' : quotaRemaining}
          </p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {isUnlimited
              ? 'Accès administrateur sans limite'
              : `${profile?.aiUsedThisMonth ?? 0} utilisés sur ${profile?.aiQuotaLimit ?? 25}`}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Abonnement actuel</p>
          <p className="font-display text-xl font-bold text-[#0A1128] mt-1.5">
            {isUnlimited ? 'Administrateur' : PLAN_LABELS[profile?.plan ?? 'free']}
          </p>
          <button
            onClick={() => onNavigate('profile')}
            className="text-xs font-medium text-[#2563EB] hover:underline mt-1 cursor-pointer"
          >
            Gérer le forfait
          </button>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Actions récentes</p>
          <p className="font-display text-2xl font-bold text-[#0A1128] tabular-nums mt-1">
            {loading ? '—' : activities.length}
          </p>
          <button
            onClick={() => onNavigate('library')}
            className="text-xs font-medium text-slate-600 hover:text-[#0A1128] mt-1 cursor-pointer"
          >
            Ouvrir la bibliothèque
          </button>
        </div>
      </div>

      {/* Quick Access to Generators */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="font-display text-sm font-bold text-[#0A1128]">Accès rapide aux outils</h3>
          <button
            onClick={() => onNavigate('templates')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            Parcourir les modèles (CV, Business Plan, Facture…)
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              key: 'cv_generator' as RouteKey,
              icon: FileText,
              title: 'Générateur de CV',
              desc: 'Créer, adapter ou améliorer un CV.',
              accent: 'text-[#2563EB]',
            },
            {
              key: 'cover_letter' as RouteKey,
              icon: PenTool,
              title: 'Lettre de motivation',
              desc: '4 styles professionnels prêts à exporter.',
              accent: 'text-[#0A1128]',
            },
            {
              key: 'academic' as RouteKey,
              icon: BookOpen,
              title: 'Module académique',
              desc: 'Rapports, mémoires, plans et exposés.',
              accent: 'text-[#6D28D9]',
            },
            {
              key: 'assistant' as RouteKey,
              icon: MessageSquareText,
              title: 'Assistant IA',
              desc: 'Analyser PDF, Word, TXT ou comparer.',
              accent: 'text-[#2563EB]',
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.key}
                onClick={() => onNavigate(tool.key)}
                className="text-left bg-white border border-slate-200 hover:border-[#2563EB] rounded-xl p-5 transition-colors group cursor-pointer"
              >
                <Icon className={`w-5 h-5 ${tool.accent} mb-3`} />
                <p className="font-display text-sm font-bold text-[#0A1128] flex items-center justify-between gap-2">
                  <span>{tool.title}</span>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#2563EB] transition-colors" />
                </p>
                <p className="text-xs text-slate-500 mt-1">{tool.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Recent Docs + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0A1128]">Documents récents</h3>
            <button
              onClick={() => onNavigate('library')}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              Tout voir
            </button>
          </div>

          {loading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
            </div>
          ) : recentDocs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#0A1128]">Aucun document pour le moment</p>
              <p className="text-xs text-slate-500 mt-1">
                Créez votre premier CV, une lettre ou un document libre pour démarrer.
              </p>
              <button
                onClick={onCreateBlankDoc}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0A1128] rounded-lg hover:bg-[#111D3B] cursor-pointer"
              >
                Créer mon premier document
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="px-6 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
                >
                  <button
                    onClick={() => onOpenDetail(doc.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[#0A1128] truncate">{doc.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {CATEGORY_LABELS[doc.category]} · {STATUS_LABELS[doc.status]} · {doc.wordCount} mots
                    </p>
                  </button>
                  <button
                    onClick={() => onOpenEditor(doc.id)}
                    className="px-3 py-1.5 text-xs font-medium text-[#0A1128] border border-slate-300 rounded-md hover:bg-white cursor-pointer shrink-0"
                  >
                    Éditer
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-sm font-bold text-[#0A1128]">Historique des activités</h3>
          </div>
          {loading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
            </div>
          ) : activities.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Vos créations, générations IA et mises à jour apparaîtront ici.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activities.map((act) => (
                <div key={act.id} className="px-6 py-3">
                  <p className="text-xs font-medium text-[#0A1128] truncate">{act.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {act.createdAt?.toDate ? act.createdAt.toDate().toLocaleString('fr-FR') : 'À l’instant'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
