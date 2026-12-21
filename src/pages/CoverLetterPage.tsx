import { AlertTriangle, Download, Loader2, Save, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { postAiJson } from '../lib/apiClient.ts';
import { exportAsDocx, exportAsPdf, exportAsTxt } from '../lib/exporters.ts';
import { createDocument, logActivity, logAIRequest } from '../lib/firestoreService.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';

interface CoverLetterPageProps {
  onOpenEditor: (documentId: string) => void;
}

interface CoverLetterResponse {
  subject: string;
  letterHtml: string;
  missingDetails: string[];
  tips: string[];
}

export function CoverLetterPage({ onOpenEditor }: CoverLetterPageProps) {
  const { user, profile, isUnlimited, locale, recordAiUsage } = useAuth();
  const { showToast } = useToast();
  const [style, setStyle] = useState<'classique' | 'moderne' | 'concis' | 'tres_professionnel'>('moderne');
  const [candidateName, setCandidateName] = useState(profile?.displayName || '');
  const [candidateContact, setCandidateContact] = useState([user?.email, profile?.phone].filter(Boolean).join(' · '));
  const [city, setCity] = useState(profile?.city || '');
  const [candidateProfile, setCandidateProfile] = useState(profile?.profession || '');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [jobOffer, setJobOffer] = useState('');
  const [relevantExperiences, setRelevantExperiences] = useState('');
  const [skills, setSkills] = useState('');
  const [motivations, setMotivations] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CoverLetterResponse | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleGenerate = async () => {
    if (!candidateName.trim() || !jobTitle.trim() || !companyName.trim()) {
      setError('Veuillez renseigner votre nom, le poste recherché et l’entreprise.');
      return;
    }
    if (!isUnlimited && profile && profile.aiUsedThisMonth >= profile.aiQuotaLimit) {
      const msg = 'Votre quota mensuel de requêtes IA est atteint. Passez à une offre supérieure depuis la page Tarifs.';
      setError(msg);
      showToast(msg, 'warning');
      if (user) {
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'cover_letter',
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
      const res = await postAiJson<CoverLetterResponse & { provider?: string; model?: string }>('/api/ai/cover-letter', {
        language: locale,
        style,
        candidateName,
        candidateContact,
        candidateProfile,
        jobTitle,
        companyName,
        recipientName,
        city,
        jobOffer,
        relevantExperiences,
        skills,
        motivations,
      });
      setResult({ ...res, letterHtml: sanitizeHtml(res.letterHtml) });
      await recordAiUsage();
      if (user) {
        await logActivity(user.uid, 'ai_generation', `Lettre : ${jobTitle} — ${companyName}`, 'cover_letter', '');
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'cover_letter',
          provider: res.provider || 'gemini',
          model: res.model || 'gemini-helium',
          status: 'succeeded',
          estimatedCostFcfa: 3,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la génération.';
      setError(message);
      showToast(message, 'error');
      if (user) {
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'cover_letter',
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
        title: `Lettre — ${jobTitle} (${companyName})`,
        category: 'cover_letter',
        templateId: style,
        language: locale,
        status: 'draft',
        contentHtml: `<h2>Objet : ${result.subject}</h2>\n${result.letterHtml}`,
        versionSummary: `Style ${style}`,
      });
      onOpenEditor(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer la lettre.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1128]">Générateur de lettres de motivation</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Créez une lettre personnalisée et structurée sans faits inventés, prête à modifier et exporter.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#0A1128] mb-2">Style de rédaction</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'classique', label: 'Classique' },
                  { id: 'moderne', label: 'Moderne' },
                  { id: 'concis', label: 'Concis' },
                  { id: 'tres_professionnel', label: 'Très professionnel' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStyle(opt.id)}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    style === opt.id
                      ? 'bg-[#0A1128] text-white border-[#0A1128]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Votre nom complet *"
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Ville (ex. Yaoundé)"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Poste recherché *"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Entreprise cible *"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Coordonnées (e-mail / tél.)"
              value={candidateContact}
              onChange={(e) => setCandidateContact(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Destinataire (facultatif)"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Votre profil actuel (ex. Diplômé en génie logiciel avec 2 ans d’expérience)"
            value={candidateProfile}
            onChange={(e) => setCandidateProfile(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <textarea
            rows={3}
            placeholder="Offre d’emploi ou contexte (facultatif)"
            value={jobOffer}
            onChange={(e) => setJobOffer(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Expériences pertinentes"
            value={relevantExperiences}
            onChange={(e) => setRelevantExperiences(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Compétences clés"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <textarea
            rows={2}
            placeholder="Vos motivations pour ce poste et cette entreprise"
            value={motivations}
            onChange={(e) => setMotivations(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="w-full py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Générer la lettre de motivation
          </button>
        </div>

        <div className="xl:col-span-7 space-y-4">
          {!result ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center">
              <p className="font-display text-base font-semibold text-[#0A1128]">Votre lettre apparaîtra ici</p>
              <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
                Complétez les informations à gauche puis lancez la génération pour relire, enregistrer ou exporter votre lettre.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#0A1128]">Objet : {result.subject}</p>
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
                    onClick={() => exportAsPdf(`Lettre-${companyName}`, result.letterHtml)}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportAsDocx(`Lettre-${companyName}`, result.letterHtml)}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    DOCX
                  </button>
                  <button
                    type="button"
                    onClick={() => exportAsTxt(`Lettre-${companyName}`, result.letterHtml)}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    TXT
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

              <div
                className="p-8 doc-editor-content text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(result.letterHtml) }}
              />

              {(result.missingDetails.length > 0 || result.tips.length > 0) && (
                <div className="px-6 py-5 bg-slate-50 border-t border-slate-200 space-y-4">
                  {result.missingDetails.length > 0 && (
                    <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      <p className="font-semibold flex items-center gap-1.5 mb-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Éléments à vérifier / compléter
                      </p>
                      <ul className="space-y-1">
                        {result.missingDetails.map((d, i) => (
                          <li key={i}>— {d}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.tips.length > 0 && (
                    <div className="text-xs text-slate-600">
                      <p className="font-semibold text-[#0A1128] mb-1">Conseils de personnalisation</p>
                      <ul className="space-y-1">
                        {result.tips.map((t, i) => (
                          <li key={i}>• {t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {result && (
        <ExportPreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={`Lettre — ${jobTitle} (${companyName})`}
          html={`<h2>Objet : ${result.subject}</h2>\n${result.letterHtml}`}
          onExported={(format) => {
            if (user) {
              void logActivity(user.uid, 'export', `Export ${format.toUpperCase()} : Lettre ${companyName}`, 'cover_letter', '');
            }
          }}
        />
      )}
    </div>
  );
}
