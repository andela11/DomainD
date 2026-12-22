import { Download, ImagePlus, Loader2, Save, Sparkles, Trash2 } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import {
  AcademicDesignThumbnail,
  AcademicTemplatePreview,
} from '../components/AcademicTemplatePreview.tsx';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { exportDesignedAcademicPdf } from '../lib/academicDesignExporter.ts';
import {
  ACADEMIC_DESIGNS,
  ACADEMIC_PALETTES,
  getAcademicPaletteById,
  type AcademicDesignId,
  type AcademicDocumentMeta,
} from '../lib/academicThemes.ts';
import { postAiJson } from '../lib/apiClient.ts';
import { exportAsDocx } from '../lib/exporters.ts';
import { createDocument, logActivity, logAIRequest } from '../lib/firestoreService.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';

interface AcademicGeneratorPageProps {
  onOpenEditor: (documentId: string) => void;
}

interface AcademicResponse {
  title: string;
  outline: string[];
  contentHtml: string;
  verificationWarnings: string[];
}

const DOC_TYPES = [
  { id: 'rapport_stage', label: 'Rapport de stage' },
  { id: 'memoire', label: 'Mémoire' },
  { id: 'expose', label: 'Exposé' },
  { id: 'projet_tutore', label: 'Projet tutoré' },
  { id: 'travail_recherche', label: 'Travail de recherche' },
  { id: 'plan_memoire', label: 'Plan de mémoire' },
  { id: 'proposition_recherche', label: 'Proposition de recherche' },
  { id: 'resume', label: 'Résumé' },
  { id: 'synthese', label: 'Synthèse' },
  { id: 'bibliographie', label: 'Bibliographie guidée' },
] as const;

export function AcademicGeneratorPage({ onOpenEditor }: AcademicGeneratorPageProps) {
  const { user, profile, isUnlimited, locale, recordAiUsage } = useAuth();
  const { showToast } = useToast();
  const [docType, setDocType] = useState<(typeof DOC_TYPES)[number]['id']>('rapport_stage');
  const [action, setAction] = useState<'generate' | 'outline' | 'expand_section' | 'rephrase' | 'correct' | 'summarize'>('outline');
  const [topic, setTopic] = useState('');
  const [academicLevel, setAcademicLevel] = useState('Licence 3 / Master');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [authorName, setAuthorName] = useState(profile?.displayName || '');
  const [supervisor, setSupervisor] = useState('');
  const [academicYear, setAcademicYear] = useState('2025 – 2026');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [targetSection, setTargetSection] = useState('');
  const [existingNotes, setExistingNotes] = useState('');
  const [citationStyle, setCitationStyle] = useState<'APA' | 'ISO 690' | 'Chicago' | 'Autre'>('APA');

  const [design, setDesign] = useState<AcademicDesignId>('universite');
  const [paletteId, setPaletteId] = useState<string>('navy_royal');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AcademicResponse | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const palette = getAcademicPaletteById(paletteId);
  const docTypeLabel = DOC_TYPES.find((t) => t.id === docType)?.label || 'Document académique';

  const documentMeta: AcademicDocumentMeta = {
    title: result?.title || topic || docTypeLabel,
    docTypeLabel,
    institution,
    academicLevel,
    authorName,
    supervisor,
    academicYear,
    citationStyle,
    problemStatement: problemStatement.trim() || undefined,
    logoDataUrl: logoDataUrl || undefined,
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Veuillez sélectionner une image (PNG, JPG ou WebP) pour le logo.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('Le logo ne doit pas dépasser 4 Mo.', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setLogoDataUrl(canvas.toDataURL('image/png'));
          showToast('Logo de l’établissement ajouté.', 'success');
        }
      };
      img.onerror = () => showToast('Impossible de charger cette image.', 'error');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerate = async () => {
    if (topic.trim().length < 3) {
      setError('Veuillez indiquer le sujet ou le thème de votre document académique.');
      return;
    }
    if (!isUnlimited && profile && profile.aiUsedThisMonth >= profile.aiQuotaLimit) {
      const msg = 'Votre quota mensuel de requêtes IA est atteint. Passez à une offre supérieure depuis la page Tarifs.';
      setError(msg);
      showToast(msg, 'warning');
      if (user) {
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'academic',
          provider: 'gemini',
          model: 'gemini-helium',
          status: 'quota_blocked',
          estimatedCostFcfa: 0,
          errorMessage: 'Quota mensuel atteint',
        });
      }
      return;
    }
    setError('');
    setGenerating(true);
    try {
      const res = await postAiJson<AcademicResponse & { provider?: string; model?: string }>('/api/ai/academic', {
        language: locale,
        docType,
        action,
        topic,
        academicLevel,
        institution,
        problemStatement,
        targetSection,
        existingNotes,
        citationStyle,
      });
      setResult({ ...res, contentHtml: sanitizeHtml(res.contentHtml) });
      await recordAiUsage();
      if (user) {
        await logActivity(user.uid, 'ai_generation', `Académique : ${topic.slice(0, 80)}`, 'academic', '');
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'academic',
          provider: res.provider || 'gemini',
          model: res.model || 'gemini-helium',
          status: 'succeeded',
          estimatedCostFcfa: 5,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la génération académique.';
      setError(message);
      showToast(message, 'error');
      if (user) {
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'academic',
          provider: 'gemini',
          model: 'gemini-helium',
          status: 'failed',
          estimatedCostFcfa: 0,
          errorMessage: message,
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!user || !result) return;
    setSaving(true);
    try {
      const id = await createDocument({
        ownerId: user.uid,
        title: result.title || topic,
        category: 'academic',
        templateId: `${docType}:${design}:${paletteId}`,
        language: locale,
        status: 'draft',
        contentHtml: result.contentHtml,
        versionSummary: `Généré (${docTypeLabel} · Design ${design})`,
      });
      onOpenEditor(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer le document.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportDesignPdf = () => {
    exportDesignedAcademicPdf({
      meta: documentMeta,
      design,
      palette,
      outline: result?.outline || [],
      contentHtml: result?.contentHtml || '',
    });
    if (user) {
      void logActivity(
        user.uid,
        'export',
        `Export PDF Design (${design}) : ${documentMeta.title}`,
        'academic',
        '',
      );
    }
    showToast('Document académique exporté en PDF haute qualité.', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1128]">Générateur de documents académiques</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Choisissez votre mise en page, personnalisez la page de garde et générez vos rapports de stage, mémoires, exposés et synthèses.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type de document</label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as (typeof DOC_TYPES)[number]['id'])}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Action souhaitée</label>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value as typeof action)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="outline">Générer un plan détaillé</option>
                <option value="generate">Structurer et rédiger</option>
                <option value="expand_section">Développer une section</option>
                <option value="rephrase">Reformuler un texte</option>
                <option value="correct">Corriger un texte</option>
                <option value="summarize">Résumer / synthétiser</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Sujet / Thème *</label>
            <input
              type="text"
              placeholder="Ex. Digitalisation des services bancaires au Cameroun"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Niveau (ex. Master 2)"
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={citationStyle}
              onChange={(e) => setCitationStyle(e.target.value as typeof citationStyle)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              <option value="APA">Norme APA</option>
              <option value="ISO 690">Norme ISO 690</option>
              <option value="Chicago">Chicago</option>
              <option value="Autre">Autre norme</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Université / École / Filière (facultatif)"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          {/* Cover page metadata */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <p className="text-xs font-semibold text-[#0A1128]">Informations de la page de garde</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Auteur (Nom et prénom)"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Encadreur / Directeur"
                value={supervisor}
                onChange={(e) => setSupervisor(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="Année académique"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-36 px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-dashed border-slate-300 rounded-lg hover:border-[#2563EB] cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{logoDataUrl ? 'Changer le logo' : 'Logo établissement'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl('')}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Retirer
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Problématique ou objectifs de recherche"
            value={problemStatement}
            onChange={(e) => setProblemStatement(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          {action === 'expand_section' && (
            <input
              type="text"
              placeholder="Titre de la section à développer"
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          )}

          <textarea
            rows={4}
            placeholder="Notes brutes, extrait à corriger/reformuler ou données de terrain (facultatif)"
            value={existingNotes}
            onChange={(e) => setExistingNotes(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="w-full py-2.5 px-4 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Générer la structure académique
          </button>
        </div>

        {/* Right: Design Picker + Live Preview */}
        <div className="xl:col-span-7 space-y-4">
          {/* Design Gallery Picker */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0A1128]">Designs académiques</h3>
                <p className="text-[11px] text-slate-500">
                  Choisissez une mise en page de couverture et de document puis personnalisez la couleur.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportDesignPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> PDF Design
                </button>
                {result && (
                  <>
                    <button
                      type="button"
                      onClick={() => void exportAsDocx(result.title || topic, result.contentHtml)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      Word
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Aperçu texte
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0A1128] hover:bg-[#111D3B] rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Éditeur
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 6 Miniature Cover Thumbnails */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {ACADEMIC_DESIGNS.map((d) => {
                const active = design === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDesign(d.id)}
                    className="flex flex-col items-center gap-1 text-center cursor-pointer group"
                    title={`${d.name} — ${d.tagline}`}
                  >
                    <AcademicDesignThumbnail design={d.id} palette={palette} active={active} />
                    <span
                      className={`text-[11px] leading-tight truncate w-full ${
                        active ? 'font-bold text-[#0A1128]' : 'text-slate-600 group-hover:text-[#0A1128]'
                      }`}
                    >
                      {d.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Color Palette Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-medium text-slate-600">Palette de couleurs :</span>
              <div className="flex items-center gap-2">
                {ACADEMIC_PALETTES.map((p) => {
                  const selected = p.id === paletteId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPaletteId(p.id)}
                      title={p.name}
                      aria-label={`Palette ${p.name}`}
                      className={`w-6 h-6 rounded-full p-0.5 border transition-transform cursor-pointer ${
                        selected ? 'scale-110 border-[#0A1128] ring-2 ring-slate-200' : 'border-slate-300 hover:scale-105'
                      }`}
                    >
                      <span
                        className="block w-full h-full rounded-full overflow-hidden"
                        style={{
                          background: `linear-gradient(135deg, ${p.primary} 50%, ${p.accent} 50%)`,
                        }}
                      />
                    </button>
                  );
                })}
                <span className="text-[11px] text-slate-500 ml-1 hidden sm:inline">{palette.name}</span>
              </div>
            </div>
          </section>

          {/* Live Designed Preview */}
          <AcademicTemplatePreview
            meta={documentMeta}
            design={design}
            palette={palette}
            outline={result?.outline || []}
            contentHtml={result?.contentHtml}
            verificationWarnings={result?.verificationWarnings || []}
          />
        </div>
      </div>

      {result && (
        <ExportPreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={result.title || topic}
          html={result.contentHtml}
          onExported={(format) => {
            if (user) {
              void logActivity(user.uid, 'export', `Export ${format.toUpperCase()} : ${result.title || topic}`, 'academic', '');
            }
          }}
        />
      )}
    </div>
  );
}
