import {
  BookOpen,
  Briefcase,
  Eye,
  FilePlus2,
  FileText,
  Loader2,
  Lock,
  PenTool,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { BUILT_IN_TEMPLATES } from '../data/defaultTemplates.ts';
import { createDocument, listDocumentTemplates } from '../lib/firestoreService.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';
import {
  CATEGORY_LABELS,
  PLAN_LABELS,
  type DocumentCategory,
  type DocumentTemplate,
  type OfficialPlanId,
  type PlanId,
  type RouteKey,
} from '../types/documind.ts';

interface TemplatesPageProps {
  onOpenEditor: (documentId: string) => void;
  onNavigate: (route: RouteKey) => void;
}

type FilterCategory = 'all' | DocumentCategory;

const PLAN_RANK: Record<OfficialPlanId, number> = {
  free: 0,
  personal: 1,
  pro: 2,
  business: 3,
};

function normalizeUserPlan(plan?: PlanId): OfficialPlanId {
  if (plan === 'student') return 'personal';
  if (plan === 'enterprise') return 'business';
  if (plan === 'personal' || plan === 'pro' || plan === 'business') return plan;
  return 'free';
}

const CATEGORY_TABS: Array<{ id: FilterCategory; label: string; icon: typeof FileText }> = [
  { id: 'all', label: 'Tous les modèles', icon: FileText },
  { id: 'professional', label: 'Business & Pro', icon: Briefcase },
  { id: 'cv', label: 'CV & Emploi', icon: FileText },
  { id: 'cover_letter', label: 'Lettres', icon: PenTool },
  { id: 'academic', label: 'Académique', icon: BookOpen },
  { id: 'note', label: 'Plans & Notes', icon: StickyNote },
];

const ACCENT_BY_CATEGORY: Record<DocumentCategory, string> = {
  cv: 'bg-[#2563EB]',
  cover_letter: 'bg-[#0A1128]',
  professional: 'bg-[#1D4ED8]',
  academic: 'bg-[#6D28D9]',
  note: 'bg-emerald-600',
};

function extractOutlinePreview(html: string): string[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const headings = Array.from(doc.querySelectorAll('h2, h3'))
    .map((el) => (el.textContent || '').trim())
    .filter(Boolean);
  return headings.slice(0, 4);
}

export function TemplatesPage({ onOpenEditor, onNavigate }: TemplatesPageProps) {
  const { user, profile, isUnlimited, locale } = useAuth();
  const { showToast } = useToast();

  const [remoteTemplates, setRemoteTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<FilterCategory>('all');
  const [queryText, setQueryText] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<DocumentTemplate | null>(null);
  const [creatingId, setCreatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listDocumentTemplates(false)
      .then((list) => {
        if (!cancelled) setRemoteTemplates(list);
      })
      .catch(() => {
        if (!cancelled) setRemoteTemplates([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allTemplates = useMemo<DocumentTemplate[]>(() => {
    const merged: DocumentTemplate[] = [...remoteTemplates];
    const existingIds = new Set(remoteTemplates.map((t) => t.id));
    for (const tpl of BUILT_IN_TEMPLATES) {
      if (!existingIds.has(tpl.id)) {
        merged.push(tpl);
      }
    }
    return merged;
  }, [remoteTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return allTemplates.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        CATEGORY_LABELS[tpl.category].toLowerCase().includes(q)
      );
    });
  }, [allTemplates, category, queryText]);

  const userRank = PLAN_RANK[normalizeUserPlan(profile?.plan)];

  const canUseTemplate = (tpl: DocumentTemplate): boolean => {
    if (isUnlimited) return true;
    return userRank >= PLAN_RANK[tpl.tier];
  };

  const handleUseTemplate = async (tpl: DocumentTemplate) => {
    if (!user) return;
    if (!canUseTemplate(tpl)) {
      showToast(
        `Ce modèle nécessite l’offre ${PLAN_LABELS[tpl.tier]}. Consultez les tarifs pour y accéder.`,
        'warning',
      );
      onNavigate('pricing');
      return;
    }

    setCreatingId(tpl.id);
    try {
      const id = await createDocument({
        ownerId: user.uid,
        title: tpl.title,
        category: tpl.category,
        templateId: tpl.id,
        language: locale,
        status: 'draft',
        contentHtml: sanitizeHtml(tpl.contentHtml),
        versionSummary: `Créé à partir du modèle « ${tpl.title} »`,
      });
      showToast(`Document créé à partir du modèle « ${tpl.title} ».`, 'success');
      setPreviewTemplate(null);
      onOpenEditor(id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de créer le document.', 'error');
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1128]">Modèles de documents</h2>
          <p className="text-sm text-slate-600 mt-0.5 max-w-2xl">
            Choisissez une structure prête à l’emploi (CV, business plan, facture FCFA, contrat, rapport de stage, mémoire…) puis personnalisez-la avec l’IA dans l’éditeur.
          </p>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Rechercher (business plan, CV, facture…)"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        {CATEGORY_TABS.map((t) => {
          const Icon = t.icon;
          const active = category === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setCategory(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#2563EB] text-[#2563EB]'
                  : 'border-transparent text-slate-600 hover:text-[#0A1128]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Templates Grid */}
      {loading && allTemplates.length === 0 ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" /> Chargement des modèles…
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="font-display text-base font-semibold text-[#0A1128]">Aucun modèle trouvé</p>
          <p className="text-xs text-slate-500 mt-1">
            Essayez un autre mot-clé ou affichez toutes les catégories.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredTemplates.map((tpl) => {
            const allowed = canUseTemplate(tpl);
            const sections = extractOutlinePreview(tpl.contentHtml);
            const isCustomAdmin = remoteTemplates.some((r) => r.id === tpl.id);
            const busy = creatingId === tpl.id;

            return (
              <article
                key={tpl.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-[#2563EB]/70 transition-colors"
              >
                {/* Miniature document paper preview */}
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(tpl)}
                  className="bg-slate-50 border-b border-slate-200 p-4 text-left cursor-pointer group"
                >
                  <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs group-hover:shadow-sm transition-shadow">
                    <div className={`h-1.5 ${ACCENT_BY_CATEGORY[tpl.category]}`} />
                    <div className="p-3.5 space-y-2 min-h-[116px]">
                      <p className="font-display text-xs font-bold text-[#0A1128] truncate">{tpl.title}</p>
                      <div className="space-y-1">
                        {sections.length > 0 ? (
                          sections.map((s, idx) => (
                            <p key={idx} className="text-[11px] text-slate-500 truncate">
                              {s}
                            </p>
                          ))
                        ) : (
                          <>
                            <div className="h-2 w-4/5 bg-slate-100 rounded" />
                            <div className="h-2 w-full bg-slate-100 rounded" />
                            <div className="h-2 w-3/4 bg-slate-100 rounded" />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                {/* Metadata + Actions */}
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                    <span className="text-[#2563EB]">
                      {CATEGORY_LABELS[tpl.category]}
                      {isCustomAdmin ? ' · Personnalisé' : ''}
                    </span>
                    <span className={allowed ? 'text-emerald-700' : 'text-amber-700 flex items-center gap-1'}>
                      {!allowed && <Lock className="w-3 h-3" />}
                      {tpl.tier === 'free' ? 'Inclus (Free)' : `Offre ${PLAN_LABELS[tpl.tier]}`}
                    </span>
                  </div>

                  <div className="flex-1">
                    <h3 className="font-display text-base font-bold text-[#0A1128]">{tpl.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{tpl.description}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A1128] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Aperçu
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleUseTemplate(tpl)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 ${
                        allowed
                          ? 'bg-[#0A1128] hover:bg-[#111D3B] text-white'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                      }`}
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : allowed ? (
                        <FilePlus2 className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      {allowed ? 'Utiliser' : 'Débloquer'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Preview Modal */}
      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium text-[#2563EB]">
                  {CATEGORY_LABELS[previewTemplate.category]} ·{' '}
                  {previewTemplate.tier === 'free'
                    ? 'Inclus (Free)'
                    : `Offre ${PLAN_LABELS[previewTemplate.tier]}`}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0A1128] mt-0.5">
                  {previewTemplate.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="p-1.5 text-slate-400 hover:text-[#0A1128] cursor-pointer"
                aria-label="Fermer l’aperçu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
              <div
                className="bg-white border border-slate-200 rounded-lg p-8 documind-prose text-sm text-slate-800 space-y-3 leading-relaxed [&_h1]:font-display [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-[#0A1128] [&_h2]:font-display [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[#0A1128] [&_h2]:pt-3 [&_h2]:border-b [&_h2]:border-slate-200 [&_h2]:pb-1 [&_h3]:font-semibold [&_h3]:text-[#0A1128] [&_h3]:pt-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_table]:my-2 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-xs [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-1.5 [&_td]:text-xs [&_hr]:border-slate-200"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(previewTemplate.contentHtml) }}
              />
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Les champs entre crochets [À compléter] sont à remplacer par vos informations réelles.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="button"
                  disabled={creatingId === previewTemplate.id}
                  onClick={() => void handleUseTemplate(previewTemplate)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {creatingId === previewTemplate.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : canUseTemplate(previewTemplate) ? (
                    <FilePlus2 className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  {canUseTemplate(previewTemplate) ? 'Utiliser ce modèle' : 'Voir les offres'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
