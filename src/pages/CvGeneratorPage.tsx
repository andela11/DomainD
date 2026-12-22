import {
  AlertTriangle,
  Camera,
  Download,
  FileUp,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { CvDesignThumbnail, CvTemplatePreview } from '../components/CvTemplatePreview.tsx';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { postAiJson, uploadAndExtractFile } from '../lib/apiClient.ts';
import { exportDesignedCvPdf } from '../lib/cvDesignExporter.ts';
import { CV_DESIGNS, CV_PALETTES, getPaletteById, type CvDesignId } from '../lib/cvThemes.ts';
import { exportAsDocx } from '../lib/exporters.ts';
import { createDocument, logActivity, logAIRequest, logUploadedFile } from '../lib/firestoreService.ts';
import type { CvFormData } from '../types/documind.ts';

interface CvGeneratorPageProps {
  onOpenEditor: (documentId: string) => void;
}

interface CvAiResponse {
  improvedSummary: string;
  improvedExperiences: Array<{
    role: string;
    company: string;
    period: string;
    location: string;
    description: string;
  }>;
  improvedSkills: string;
  suggestions: string[];
  missingInfo: string[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildCvHtml(data: CvFormData): string {
  const sections: string[] = [];
  sections.push(`<h1>${escapeHtml(data.fullName || 'Votre Nom Complet')}</h1>`);
  if (data.headline) sections.push(`<p><strong>${escapeHtml(data.headline)}</strong></p>`);
  const contactParts = [data.location, data.phone, data.email].filter(Boolean).map(escapeHtml);
  if (contactParts.length > 0) sections.push(`<p>${contactParts.join(' · ')}</p>`);

  if (data.summary.trim()) {
    sections.push(`<h2>Profil professionnel</h2><p>${escapeHtml(data.summary)}</p>`);
  }

  const validExps = data.experiences.filter((e) => e.role.trim() || e.company.trim() || e.description.trim());
  if (validExps.length > 0) {
    sections.push(`<h2>Expériences professionnelles</h2>`);
    for (const exp of validExps) {
      const header = [exp.role, exp.company].filter(Boolean).map(escapeHtml).join(' — ');
      const meta = [exp.period, exp.location].filter(Boolean).map(escapeHtml).join(' · ');
      sections.push(`<h3>${header}</h3>`);
      if (meta) sections.push(`<p><em>${meta}</em></p>`);
      if (exp.description.trim()) {
        const lines = exp.description.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.length > 1) {
          sections.push(`<ul>${lines.map((l) => `<li>${escapeHtml(l.replace(/^[-•*]\s*/, ''))}</li>`).join('')}</ul>`);
        } else {
          sections.push(`<p>${escapeHtml(exp.description)}</p>`);
        }
      }
    }
  }

  const validEdu = data.education.filter((e) => e.degree.trim() || e.institution.trim());
  if (validEdu.length > 0) {
    sections.push(`<h2>Formations</h2>`);
    for (const ed of validEdu) {
      const header = [ed.degree, ed.institution].filter(Boolean).map(escapeHtml).join(' — ');
      sections.push(`<h3>${header}</h3>`);
      if (ed.period) sections.push(`<p><em>${escapeHtml(ed.period)}</em></p>`);
      if (ed.details) sections.push(`<p>${escapeHtml(ed.details)}</p>`);
    }
  }

  if (data.skills.trim()) sections.push(`<h2>Compétences</h2><p>${escapeHtml(data.skills)}</p>`);
  if (data.languages.trim()) sections.push(`<h2>Langues</h2><p>${escapeHtml(data.languages)}</p>`);
  if (data.certifications.trim()) sections.push(`<h2>Certifications</h2><p>${escapeHtml(data.certifications)}</p>`);
  if (data.projects.trim()) sections.push(`<h2>Projets et réalisations</h2><p>${escapeHtml(data.projects)}</p>`);

  return sections.join('\n');
}

export function CvGeneratorPage({ onOpenEditor }: CvGeneratorPageProps) {
  const { user, profile, isUnlimited, locale, recordAiUsage } = useAuth();
  const { showToast } = useToast();
  const [template, setTemplate] = useState<CvDesignId>('horizon');
  const [paletteId, setPaletteId] = useState<string>('navy_blue');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const palette = getPaletteById(paletteId);
  const [mode, setMode] = useState<'generate' | 'adapt' | 'improve_imported'>('generate');
  const [jobOffer, setJobOffer] = useState('');
  const [importedCvText, setImportedCvText] = useState('');
  const [importedCvPdfBase64, setImportedCvPdfBase64] = useState('');
  const [importedFileMeta, setImportedFileMeta] = useState<{
    name: string;
    type: 'pdf' | 'docx' | 'txt';
    sizeBytes: number;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [aiResult, setAiResult] = useState<CvAiResponse | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [form, setForm] = useState<CvFormData>({
    fullName: profile?.displayName || '',
    headline: profile?.profession || '',
    email: user?.email || '',
    phone: profile?.phone || '',
    location: profile?.city || '',
    summary: '',
    experiences: [{ role: '', company: '', period: '', location: '', description: '' }],
    education: [{ degree: '', institution: profile?.institution || '', period: '', details: '' }],
    skills: '',
    languages: 'Français',
    certifications: '',
    projects: '',
  });

  const formatSizeKo = (bytes: number) => `${Math.max(0.1, bytes / 1024).toFixed(1)} Ko`;

  const clearImportedFile = () => {
    setImportedCvPdfBase64('');
    setImportedFileMeta(null);
    setImportedCvText('');
  };

  const handleImportCvFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    setSuccess('');
    try {
      const extracted = await uploadAndExtractFile(file);
      if (user) {
        void logUploadedFile({
          ownerId: user.uid,
          fileName: extracted.fileName,
          fileType: extracted.fileType,
          sizeBytes: extracted.sizeBytes,
          purpose: 'cv_import',
        });
      }
      setImportedFileMeta({
        name: extracted.fileName,
        type: extracted.fileType,
        sizeBytes: extracted.sizeBytes,
      });
      if (extracted.fileType === 'pdf') {
        setImportedCvPdfBase64(extracted.base64Pdf || '');
        setImportedCvText('');
      } else {
        setImportedCvPdfBase64('');
        setImportedCvText(extracted.extractedText);
      }
      setMode('improve_imported');
      const okMsg = `CV « ${extracted.fileName} » (${(extracted.fileType || 'txt').toUpperCase()} · ${formatSizeKo(extracted.sizeBytes)}) importé avec succès. Lancez l’optimisation IA pour l’améliorer.`;
      setSuccess(okMsg);
      showToast(okMsg, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de l’importation.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleOptimize = async () => {
    if (!isUnlimited && profile && profile.aiUsedThisMonth >= profile.aiQuotaLimit) {
      const msg = 'Votre quota mensuel de requêtes IA est atteint. Passez à une offre supérieure depuis la page Tarifs.';
      setError(msg);
      showToast(msg, 'warning');
      if (user) {
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'cv',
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
    setSuccess('');
    setGenerating(true);
    try {
      const res = await postAiJson<CvAiResponse & { provider?: string; model?: string }>('/api/ai/cv', {
        language: locale,
        mode,
        jobOffer,
        importedCvText,
        importedCvPdfBase64: importedCvPdfBase64 || undefined,
        cvData: form,
      });
      setAiResult(res);
      await recordAiUsage();
      if (user) {
        await logActivity(user.uid, 'ai_generation', `Optimisation CV : ${form.fullName || 'Candidat'}`, 'cv', '');
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'cv',
          provider: res.provider || 'gemini',
          model: res.model || 'gemini-helium',
          status: 'succeeded',
          estimatedCostFcfa: 3,
        });
      }
      setSuccess('Analyse terminée. Vérifiez les suggestions et informations manquantes ci-dessous avant d’appliquer.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de l’analyse IA.';
      setError(message);
      showToast(message, 'error');
      if (user) {
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'cv',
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

  const applyAiSuggestions = () => {
    if (!aiResult) return;
    setForm((prev) => ({
      ...prev,
      summary: aiResult.improvedSummary || prev.summary,
      skills: aiResult.improvedSkills || prev.skills,
      experiences:
        aiResult.improvedExperiences && aiResult.improvedExperiences.length > 0
          ? aiResult.improvedExperiences
          : prev.experiences,
    }));
    setSuccess('Les reformulations validées ont été appliquées à l’aperçu de votre CV.');
  };

  const handleSaveAndOpen = async () => {
    if (!user) return;
    setSaving(true);
    setError('');
    try {
      const html = buildCvHtml(form);
      const id = await createDocument({
        ownerId: user.uid,
        title: `CV — ${form.fullName || 'Sans nom'}${form.headline ? ` (${form.headline})` : ''}`,
        category: 'cv',
        templateId: template,
        language: locale,
        status: 'draft',
        contentHtml: html,
        versionSummary: `Créé avec le modèle ${template}`,
      });
      onOpenEditor(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer le CV.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1128]">Générateur intelligent de CV</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Aucune donnée inventée : si un élément manque, DOCUMIND AI vous demande de le compléter.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0A1128] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap ${
              uploading ? 'opacity-60 cursor-wait' : 'cursor-pointer'
            }`}
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" /> : <FileUp className="w-3.5 h-3.5" />}
            {uploading ? 'Analyse du fichier…' : 'Importer un CV'}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              disabled={uploading}
              onChange={handleImportCvFile}
              className="hidden"
            />
          </label>
          <button
            onClick={handleSaveAndOpen}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0A1128] hover:bg-[#111D3B] rounded-lg disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Enregistrer &amp; éditer
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          <p>{error}</p>
          {(error.toLowerCase().includes('session expirée') ||
            error.toLowerCase().includes('authentification') ||
            error.toLowerCase().includes('vous connecter')) && (
            <p className="mt-1 text-[11px] text-red-600">
              Déconnectez-vous puis reconnectez-vous pour renouveler votre session sécurisée.
            </p>
          )}
        </div>
      )}
      {success && <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{success}</div>}
      {importedFileMeta && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#0A1128]">
          <div className="flex items-center gap-2 min-w-0">
            <FileUp className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span className="font-medium truncate">{importedFileMeta.name}</span>
            <span className="text-[11px] text-slate-600 shrink-0 tabular-nums">
              {(importedFileMeta.type || 'txt').toUpperCase()} · {formatSizeKo(importedFileMeta.sizeBytes)}
            </span>
          </div>
          <button
            type="button"
            onClick={clearImportedFile}
            className="text-slate-500 hover:text-red-600 p-1 rounded cursor-pointer shrink-0"
            aria-label="Retirer le CV importé"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Form Column */}
        <div className="xl:col-span-6 space-y-6">
          {/* Personal Info */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0A1128]">01. Informations personnelles</h3>
            <div className="flex flex-wrap items-center gap-4 pb-2 border-b border-slate-100">
              {photoDataUrl ? (
                <img
                  src={photoDataUrl}
                  alt="Portrait CV"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
              )}
              <div className="flex-1 min-w-[160px]">
                <p className="text-xs font-semibold text-[#0A1128]">Photo de profil (facultative)</p>
                <p className="text-[11px] text-slate-500">Affichée sur les designs Horizon, Prestige, Studio, Atlas et Éditorial.</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 text-xs font-medium text-[#0A1128] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                  {photoDataUrl ? 'Changer' : 'Ajouter photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const img = new Image();
                        img.onload = () => {
                          const maxDim = 320;
                          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                          const canvas = document.createElement('canvas');
                          canvas.width = Math.round(img.width * scale);
                          canvas.height = Math.round(img.height * scale);
                          const ctx = canvas.getContext('2d');
                          if (ctx) {
                            // Center-crop square for crisp avatar framing
                            const side = Math.min(img.width, img.height);
                            const sx = (img.width - side) / 2;
                            const sy = (img.height - side) / 2;
                            canvas.width = maxDim;
                            canvas.height = maxDim;
                            ctx.drawImage(img, sx, sy, side, side, 0, 0, maxDim, maxDim);
                            setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.88));
                          }
                        };
                        if (typeof reader.result === 'string') {
                          img.src = reader.result;
                        }
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl('')}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Retirer la photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Nom complet"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                type="text"
                placeholder="Titre professionnel visé"
                value={form.headline}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                type="email"
                placeholder="Adresse e-mail"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                type="tel"
                placeholder="Téléphone (+237...)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                type="text"
                placeholder="Ville / Pays (ex. Douala, Cameroun)"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Résumé ou profil professionnel actuel (facultatif — l’IA peut le rédiger à partir de vos faits ci-dessous)"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </section>

          {/* Experiences */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0A1128]">02. Expériences professionnelles</h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    experiences: [...form.experiences, { role: '', company: '', period: '', location: '', description: '' }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter
              </button>
            </div>
            {form.experiences.map((exp, idx) => (
              <div key={idx} className="space-y-3 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Poste occupé"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, role: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Entreprise / Organisation"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, company: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Période (ex. 2023 – 2025)"
                    value={exp.period}
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, period: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Lieu"
                      value={exp.location}
                      onChange={(e) => {
                        const next = [...form.experiences];
                        next[idx] = { ...exp, location: e.target.value };
                        setForm({ ...form, experiences: next });
                      }}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    {form.experiences.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, experiences: form.experiences.filter((_, i) => i !== idx) })}
                        className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Supprimer cette expérience"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={3}
                  placeholder="Missions et résultats réels accomplis"
                  value={exp.description}
                  onChange={(e) => {
                    const next = [...form.experiences];
                    next[idx] = { ...exp, description: e.target.value };
                    setForm({ ...form, experiences: next });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            ))}
          </section>

          {/* Education */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0A1128]">03. Formations</h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    education: [...form.education, { degree: '', institution: '', period: '', details: '' }],
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter
              </button>
            </div>
            {form.education.map((ed, idx) => (
              <div key={idx} className="space-y-3 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Diplôme (ex. Master Informatique)"
                    value={ed.degree}
                    onChange={(e) => {
                      const next = [...form.education];
                      next[idx] = { ...ed, degree: e.target.value };
                      setForm({ ...form, education: next });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Université / École"
                    value={ed.institution}
                    onChange={(e) => {
                      const next = [...form.education];
                      next[idx] = { ...ed, institution: e.target.value };
                      setForm({ ...form, education: next });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Années"
                    value={ed.period}
                    onChange={(e) => {
                      const next = [...form.education];
                      next[idx] = { ...ed, period: e.target.value };
                      setForm({ ...form, education: next });
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Spécialité / mention"
                      value={ed.details}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[idx] = { ...ed, details: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    {form.education.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, education: form.education.filter((_, i) => i !== idx) })}
                        className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Skills / Languages / Certifications / Projects */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0A1128]">04. Compétences, langues et réalisations</h3>
            <textarea
              rows={2}
              placeholder="Compétences techniques et transversales (séparées par des virgules)"
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Langues parlées et niveaux (ex. Français natif, Anglais courant)"
              value={form.languages}
              onChange={(e) => setForm({ ...form, languages: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Certifications obtenues (facultatif)"
              value={form.certifications}
              onChange={(e) => setForm({ ...form, certifications: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Projets et réalisations notables (facultatif)"
              value={form.projects}
              onChange={(e) => setForm({ ...form, projects: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </section>

          {/* AI Optimization Controls */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0A1128]">05. Assistance IA &amp; adaptation</h3>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'generate', label: 'Optimiser & corriger' },
                  { id: 'adapt', label: 'Adapter à une offre' },
                  { id: 'improve_imported', label: 'Améliorer CV importé' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    mode === m.id
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'adapt' && (
              <textarea
                rows={4}
                placeholder="Collez ici l’offre d’emploi cible pour adapter la mise en valeur de votre CV…"
                value={jobOffer}
                onChange={(e) => setJobOffer(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            )}

            {mode === 'improve_imported' && (
              <div className="space-y-2">
                {importedFileMeta?.type === 'pdf' && (
                  <p className="text-[11px] text-[#1D4ED8] bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
                    Le PDF « {importedFileMeta.name} » sera analysé directement par l’IA. Ajoutez ci-dessous des précisions facultatives.
                  </p>
                )}
                <textarea
                  rows={4}
                  placeholder={
                    importedFileMeta?.type === 'pdf'
                      ? 'Précisions facultatives sur le CV PDF importé (ex. poste visé, éléments à mettre en avant)…'
                      : 'Texte extrait du CV importé (ou importez un fichier PDF/DOCX/TXT en haut)…'
                  }
                  value={importedCvText}
                  onChange={(e) => setImportedCvText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleOptimize}
              disabled={generating}
              className="w-full py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Optimiser mon CV avec l’IA
            </button>
          </section>
        </div>

        {/* Right Preview & AI Suggestions Column */}
        <div className="xl:col-span-6 space-y-6 xl:sticky xl:top-24">
          {aiResult && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-base font-bold text-[#0A1128]">Propositions de l’IA</h3>
                <button
                  onClick={applyAiSuggestions}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0A1128] hover:bg-[#111D3B] rounded-lg cursor-pointer"
                >
                  Appliquer à l’aperçu
                </button>
              </div>
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                {aiResult.improvedSummary}
              </p>

              {aiResult.missingInfo.length > 0 && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Informations manquantes à compléter par vos soins
                  </p>
                  <ul className="space-y-1 text-xs text-amber-800">
                    {aiResult.missingInfo.map((info, i) => (
                      <li key={i}>— {info}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiResult.suggestions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#0A1128] mb-1.5">Conseils d’amélioration</p>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {aiResult.suggestions.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Design Gallery Picker + Color Palettes + Export Bar */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0A1128]">Designs de CV</h3>
                <p className="text-[11px] text-slate-500">
                  Choisissez une mise en page puis personnalisez la couleur.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    exportDesignedCvPdf({
                      form,
                      design: template,
                      palette,
                      photoDataUrl: photoDataUrl || undefined,
                    });
                    if (user) {
                      void logActivity(
                        user.uid,
                        'export',
                        `Export PDF Design (${template}) : CV ${form.fullName || ''}`,
                        'cv',
                        '',
                      );
                    }
                    showToast('CV exporté en PDF haute qualité.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> PDF Design
                </button>
                <button
                  type="button"
                  onClick={() => void exportAsDocx(`CV-${form.fullName || 'documind'}`, buildCvHtml(form))}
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
              </div>
            </div>

            {/* 6 Visual Design Thumbnails */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {CV_DESIGNS.map((d) => {
                const active = template === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setTemplate(d.id)}
                    className="flex flex-col items-center gap-1 text-center cursor-pointer group"
                    title={`${d.name} — ${d.tagline}`}
                  >
                    <CvDesignThumbnail design={d.id} palette={palette} active={active} />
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
                {CV_PALETTES.map((p) => {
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
              </div>
            </div>
          </section>

          {/* Live Canva-Grade CV Preview */}
          <CvTemplatePreview
            form={form}
            design={template}
            palette={palette}
            photoDataUrl={photoDataUrl || undefined}
          />
        </div>
      </div>
      <ExportPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`CV — ${form.fullName || 'Candidat'}`}
        html={buildCvHtml(form)}
        onExported={(format) => {
          if (user) {
            void logActivity(user.uid, 'export', `Export ${format.toUpperCase()} : CV ${form.fullName || ''}`, 'cv', '');
          }
        }}
      />
    </div>
  );
}
