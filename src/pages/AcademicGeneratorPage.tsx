import { AlertTriangle, Download, Loader2, Save, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { postAiJson } from '../lib/apiClient.ts';
import { exportAsDocx, exportAsPdf } from '../lib/exporters.ts';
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
  const [problemStatement, setProblemStatement] = useState('');
  const [targetSection, setTargetSection] = useState('');
  const [existingNotes, setExistingNotes] = useState('');
  const [citationStyle, setCitationStyle] = useState<'APA' | 'ISO 690' | 'Chicago' | 'Autre'>('APA');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AcademicResponse | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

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
        templateId: docType,
        language: locale,
        status: 'draft',
        contentHtml: result.contentHtml,
        versionSummary: `Généré (${DOC_TYPES.find((t) => t.id === docType)?.label || docType})`,
      });
      onOpenEditor(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer le document.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1128]">Générateur de documents académiques</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Plans structurés, chapitres, rapports de stage et synthèses. Les références à vérifier sont explicitement signalées.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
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

        <div className="xl:col-span-7 space-y-4">
          {!result ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center">
              <p className="font-display text-base font-semibold text-[#0A1128]">Votre document académique apparaîtra ici</p>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Sélectionnez votre type de travail et renseignez le sujet pour obtenir un plan, un chapitre structuré ou une synthèse rigoureuse.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-sm font-bold text-[#0A1128] truncate max-w-md">{result.title}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Aperçu &amp; export
                  </button>
                  <button
                    type="button"
                    onClick={() => exportAsPdf(result.title, result.contentHtml)}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportAsDocx(result.title, result.contentHtml)}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    DOCX
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0A1128] hover:bg-[#111D3B] rounded-md cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Ouvrir dans l’éditeur
                  </button>
                </div>
              </div>

              {result.verificationWarnings.length > 0 && (
                <div className="mx-6 mt-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <p className="font-semibold flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Vérification bibliographique et factuelle requise
                  </p>
                  <ul className="space-y-1">
                    {result.verificationWarnings.map((w, i) => (
                      <li key={i}>— {w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.outline.length > 0 && (
                <div className="mx-6 mt-5 p-4 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-[#0A1128] mb-2">Plan structuré</p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
                    {result.outline.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ol>
                </div>
              )}

              <div
                className="p-8 doc-editor-content text-sm"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(result.contentHtml) }}
              />
            </div>
          )}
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
