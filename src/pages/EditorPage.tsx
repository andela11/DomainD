import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Download,
  History,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Printer,
  Redo2,
  Save,
  Sparkles,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { postAiJson } from '../lib/apiClient.ts';
import { exportAsDocx, exportAsPdf, exportAsTxt } from '../lib/exporters.ts';
import {
  createDocument,
  getDocumentById,
  listDocumentVersions,
  listFolders,
  logActivity,
  logAIRequest,
  updateDocument,
} from '../lib/firestoreService.ts';
import { countWords, htmlToPlainText, sanitizeHtml } from '../lib/sanitizeHtml.ts';
import type { DocumentCategory, DocumentRecord, DocumentStatus, DocumentVersion, Folder } from '../types/documind.ts';

interface EditorPageProps {
  documentId: string | null;
  onDocumentCreated: (newId: string) => void;
}

const AI_ACTIONS = [
  { id: 'correct', label: 'Corriger' },
  { id: 'rephrase', label: 'Reformuler' },
  { id: 'summarize', label: 'Résumer' },
  { id: 'expand', label: 'Développer' },
  { id: 'simplify', label: 'Simplifier' },
  { id: 'improve_style', label: 'Améliorer le style' },
  { id: 'continue', label: 'Continuer la rédaction' },
] as const;

export function EditorPage({ documentId, onDocumentCreated }: EditorPageProps) {
  const { user, profile, isUnlimited, locale, recordAiUsage } = useAuth();
  const { showToast } = useToast();
  const editorRef = useRef<HTMLDivElement>(null);
  const autosaveTimer = useRef<number | null>(null);

  const [docMeta, setDocMeta] = useState<DocumentRecord | null>(null);
  const [title, setTitle] = useState('Nouveau document');
  const [category, setCategory] = useState<DocumentCategory>('professional');
  const [status, setStatus] = useState<DocumentStatus>('draft');
  const [folderId, setFolderId] = useState('');
  const [folders, setFolders] = useState<Folder[]>([]);
  const [wordCount, setWordCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'dirty'>('idle');
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);

  // AI suggestion state (always requires explicit user validation before applying)
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [pendingSuggestion, setPendingSuggestion] = useState<{ actionLabel: string; html: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    void listFolders(user.uid).then(setFolders).catch(() => undefined);
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    const loadDoc = async () => {
      if (!documentId) {
        setDocMeta(null);
        setTitle('Nouveau document');
        setCategory('professional');
        setStatus('draft');
        setFolderId('');
        if (editorRef.current) {
          editorRef.current.innerHTML = '<p>Commencez à rédiger votre document ici…</p>';
          setWordCount(countWords(editorRef.current.innerText));
        }
        return;
      }

      setLoading(true);
      setError('');
      try {
        const fetched = await getDocumentById(documentId);
        if (cancelled) return;
        if (!fetched) {
          setError('Document introuvable ou accès non autorisé.');
          return;
        }
        setDocMeta(fetched);
        setTitle(fetched.title);
        setCategory(fetched.category);
        setStatus(fetched.status);
        setFolderId(fetched.folderId || '');
        if (editorRef.current) {
          editorRef.current.innerHTML = sanitizeHtml(fetched.contentHtml);
          setWordCount(fetched.wordCount || countWords(htmlToPlainText(fetched.contentHtml)));
        }
        setSaveState('saved');
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Erreur de chargement du document.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadDoc();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const persistDocument = useCallback(
    async (createVersionSnapshot: boolean, versionSummary = 'Sauvegarde manuelle') => {
      if (!user || !editorRef.current) return;
      const html = sanitizeHtml(editorRef.current.innerHTML);
      setSaving(true);
      setError('');
      try {
        if (!docMeta) {
          const newId = await createDocument({
            ownerId: user.uid,
            folderId,
            title: title.trim() || 'Nouveau document',
            category,
            language: locale,
            status,
            contentHtml: html,
            versionSummary: 'Création dans l’éditeur',
          });
          onDocumentCreated(newId);
        } else {
          const nextVersion = await updateDocument(
            docMeta.id,
            user.uid,
            { title, folderId, category, status, contentHtml: html },
            createVersionSnapshot,
            docMeta.versionCount,
            versionSummary,
          );
          setDocMeta({ ...docMeta, title, folderId, category, status, versionCount: nextVersion, contentHtml: html });
          if (createVersionSnapshot) {
            await logActivity(user.uid, 'document_updated', `Version ${nextVersion} : ${title}`, category, docMeta.id);
          }
        }
        setSaveState('saved');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
      } finally {
        setSaving(false);
      }
    },
    [user, docMeta, title, folderId, category, status, locale, onDocumentCreated],
  );

  const scheduleAutosave = () => {
    setSaveState('dirty');
    if (editorRef.current) {
      setWordCount(countWords(editorRef.current.innerText));
    }
    if (!docMeta) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => {
      void persistDocument(false);
    }, 2200);
  };

  useEffect(() => {
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, []);

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    scheduleAutosave();
  };

  const insertTable = () => {
    const html = `<table><thead><tr><th>Colonne 1</th><th>Colonne 2</th><th>Colonne 3</th></tr></thead><tbody><tr><td>Données</td><td>Données</td><td>Données</td></tr><tr><td>Données</td><td>Données</td><td>Données</td></tr></tbody></table><p></p>`;
    editorRef.current?.focus();
    document.execCommand('insertHTML', false, html);
    scheduleAutosave();
  };

  const openVersionsDrawer = async () => {
    if (!docMeta || !user) return;
    setShowVersions(true);
    try {
      const list = await listDocumentVersions(docMeta.id, user.uid);
      setVersions(list);
    } catch {
      setVersions([]);
    }
  };

  const restoreVersion = (ver: DocumentVersion) => {
    if (!editorRef.current) return;
    editorRef.current.innerHTML = sanitizeHtml(ver.contentHtml);
    setTitle(ver.title);
    setWordCount(countWords(htmlToPlainText(ver.contentHtml)));
    setShowVersions(false);
    setSaveState('dirty');
  };

  const runEditorAiAction = async (actionId: (typeof AI_ACTIONS)[number]['id'], actionLabel: string) => {
    if (!editorRef.current || !user) return;
    if (!isUnlimited && profile && profile.aiUsedThisMonth >= profile.aiQuotaLimit) {
      const msg = 'Votre quota mensuel de requêtes IA est atteint. Passez à une offre supérieure depuis votre Profil ou la page Tarifs.';
      setError(msg);
      showToast(msg, 'warning');
      void logAIRequest({
        ownerId: user.uid,
        operationType: 'editor_action',
        provider: 'gemini',
        model: 'gemini-helium',
        status: 'quota_blocked',
        estimatedCostFcfa: 0,
        errorMessage: 'Quota mensuel atteint',
      });
      return;
    }

    const selection = window.getSelection();
    const selectedText = selection && selection.toString().trim().length > 0
      ? selection.toString().trim()
      : editorRef.current.innerText.trim();

    if (!selectedText) {
      setError('Saisissez ou sélectionnez du texte dans l’éditeur avant de lancer une action IA.');
      return;
    }

    setError('');
    setAiLoading(actionId);
    try {
      const res = await postAiJson<{ suggestedHtml: string; provider?: string; model?: string }>('/api/ai/editor-action', {
        language: locale,
        action: actionId,
        selectedText: selectedText.slice(0, 20000),
        documentContext: editorRef.current.innerText.slice(0, 8000),
      });
      setPendingSuggestion({ actionLabel, html: sanitizeHtml(res.suggestedHtml) });
      await recordAiUsage();
      void logAIRequest({
        ownerId: user.uid,
        operationType: 'editor_action',
        provider: res.provider || 'gemini',
        model: res.model || 'gemini-helium',
        status: 'succeeded',
        estimatedCostFcfa: 2,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors du traitement IA.';
      setError(message);
      showToast(message, 'error');
      void logAIRequest({
        ownerId: user.uid,
        operationType: 'editor_action',
        provider: 'gemini',
        model: 'gemini-helium',
        status: 'failed',
        estimatedCostFcfa: 0,
        errorMessage: message,
      });
    } finally {
      setAiLoading(null);
    }
  };

  const applySuggestion = (mode: 'replace' | 'append') => {
    if (!editorRef.current || !pendingSuggestion) return;
    if (mode === 'replace') {
      editorRef.current.innerHTML = sanitizeHtml(pendingSuggestion.html);
    } else {
      editorRef.current.innerHTML = sanitizeHtml(`${editorRef.current.innerHTML}\n${pendingSuggestion.html}`);
    }
    setPendingSuggestion(null);
    scheduleAutosave();
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" /> Chargement de l’éditeur…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Meta Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleAutosave();
            }}
            placeholder="Titre du document"
            className="font-display text-base font-bold text-[#0A1128] px-2 py-1 border border-transparent hover:border-slate-300 focus:border-[#2563EB] rounded-md focus:outline-none min-w-[200px] flex-1"
          />
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as DocumentCategory);
              scheduleAutosave();
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="professional">Professionnel</option>
            <option value="cv">CV</option>
            <option value="cover_letter">Lettre de motivation</option>
            <option value="academic">Académique</option>
            <option value="note">Notes</option>
          </select>
          <select
            value={folderId}
            onChange={(e) => {
              setFolderId(e.target.value);
              scheduleAutosave();
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">Sans dossier</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as DocumentStatus);
              scheduleAutosave();
            }}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="draft">Brouillon</option>
            <option value="final">Finalisé</option>
            <option value="archived">Archivé</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500 tabular-nums mr-1">
            {saving ? 'Sauvegarde…' : saveState === 'saved' ? 'Enregistré' : 'Modifications non enregistrées'} · {wordCount} mots
          </span>
          {docMeta && (
            <button
              onClick={() => void openVersionsDrawer()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" /> v{docMeta.versionCount}
            </button>
          )}
          <button
            onClick={() => void persistDocument(true, 'Version sauvegardée manuellement')}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A1128] hover:bg-[#111D3B] rounded-lg cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Sauvegarder
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 no-print">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Main Editor Sheet */}
        <div className="xl:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Rich Text Formatting Toolbar */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1 no-print">
            <button onClick={() => execFormat('undo')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Annuler">
              <Undo2 className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('redo')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Restaurer">
              <Redo2 className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-slate-300 mx-1" />
            <button onClick={() => execFormat('formatBlock', 'H1')} className="px-2 py-1 text-xs font-bold rounded hover:bg-slate-200 cursor-pointer">
              H1
            </button>
            <button onClick={() => execFormat('formatBlock', 'H2')} className="px-2 py-1 text-xs font-bold rounded hover:bg-slate-200 cursor-pointer">
              H2
            </button>
            <button onClick={() => execFormat('formatBlock', 'H3')} className="px-2 py-1 text-xs font-semibold rounded hover:bg-slate-200 cursor-pointer">
              H3
            </button>
            <button onClick={() => execFormat('formatBlock', 'P')} className="px-2 py-1 text-xs rounded hover:bg-slate-200 cursor-pointer">
              P
            </button>
            <div className="w-px h-5 bg-slate-300 mx-1" />
            <button onClick={() => execFormat('bold')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Gras">
              <Bold className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('italic')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Italique">
              <Italic className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('underline')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Souligné">
              <Underline className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-slate-300 mx-1" />
            <button onClick={() => execFormat('insertUnorderedList')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Liste à puces">
              <List className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('insertOrderedList')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Liste numérotée">
              <ListOrdered className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-slate-300 mx-1" />
            <button onClick={() => execFormat('justifyLeft')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Aligner à gauche">
              <AlignLeft className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('justifyCenter')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Centrer">
              <AlignCenter className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('justifyRight')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Aligner à droite">
              <AlignRight className="w-4 h-4" />
            </button>
            <button onClick={() => execFormat('justifyFull')} className="p-1.5 rounded hover:bg-slate-200 cursor-pointer" title="Justifier">
              <AlignJustify className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-slate-300 mx-1" />
            <button onClick={insertTable} className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-slate-200 cursor-pointer" title="Insérer un tableau">
              <Table2 className="w-4 h-4" /> Tableau
            </button>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Aperçu &amp; export
              </button>
              <button
                type="button"
                onClick={() => exportAsPdf(title, editorRef.current?.innerHTML || '')}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-300 bg-white rounded hover:bg-slate-100 cursor-pointer"
                title="Export PDF rapide"
              >
                PDF
              </button>
              <button
                type="button"
                onClick={() => void exportAsDocx(title, editorRef.current?.innerHTML || '')}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-300 bg-white rounded hover:bg-slate-100 cursor-pointer"
                title="Export Word rapide"
              >
                DOCX
              </button>
              <button
                type="button"
                onClick={() => exportAsTxt(title, editorRef.current?.innerHTML || '')}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-300 bg-white rounded hover:bg-slate-100 cursor-pointer"
              >
                TXT
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="p-1.5 border border-slate-300 bg-white rounded hover:bg-slate-100 cursor-pointer"
                title="Imprimer / Aperçu A4"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* ContentEditable Surface */}
          <div className="p-8 sm:p-12 bg-white">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={scheduleAutosave}
              className="doc-editor-content max-w-3xl mx-auto text-[15px]"
            />
          </div>
        </div>

        {/* Right: Integrated AI Editorial Panel */}
        <aside className="xl:col-span-3 space-y-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              <h3 className="font-display text-sm font-bold text-[#0A1128]">Actions IA</h3>
            </div>
            <p className="text-xs text-slate-500">
              Sélectionnez un passage (ou laissez vide pour tout le document). Chaque suggestion doit être validée avant d’être appliquée.
            </p>
            <div className="space-y-1.5">
              {AI_ACTIONS.map((act) => (
                <button
                  key={act.id}
                  disabled={aiLoading !== null}
                  onClick={() => void runEditorAiAction(act.id, act.label)}
                  className="w-full py-2 px-3 text-left text-xs font-medium text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-[#1D4ED8] border border-slate-200 rounded-lg transition-colors flex items-center justify-between cursor-pointer disabled:opacity-50"
                >
                  <span>{act.label}</span>
                  {aiLoading === act.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                </button>
              ))}
            </div>
          </div>

          {pendingSuggestion && (
            <div className="bg-white border border-[#2563EB] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#0A1128]">
                  Suggestion : {pendingSuggestion.actionLabel}
                </p>
                <button
                  onClick={() => setPendingSuggestion(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div
                className="max-h-60 overflow-y-auto text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(pendingSuggestion.html) }}
              />
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => applySuggestion('replace')}
                  className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Valider et remplacer
                </button>
                <button
                  onClick={() => applySuggestion('append')}
                  className="w-full py-2 px-3 text-xs font-medium text-[#0A1128] border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Insérer à la suite
                </button>
                <button
                  onClick={() => setPendingSuggestion(null)}
                  className="w-full py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Rejeter
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Version History Modal */}
      {showVersions && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0A1128]">Historique des versions</h3>
              <button onClick={() => setShowVersions(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              {versions.length === 0 ? (
                <p className="text-sm text-slate-500">Aucune version archivée pour ce document.</p>
              ) : (
                versions.map((v) => (
                  <div key={v.id} className="p-3.5 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0A1128]">
                        Version {v.versionNumber} — {v.summary}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {v.createdAt?.toDate ? v.createdAt.toDate().toLocaleString('fr-FR') : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => restoreVersion(v)}
                      className="px-3 py-1.5 text-xs font-medium text-[#2563EB] border border-blue-200 bg-blue-50 rounded-md hover:bg-blue-100 cursor-pointer shrink-0"
                    >
                      Restaurer
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      <ExportPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={title}
        html={editorRef.current?.innerHTML || ''}
        onExported={(format) => {
          if (user) {
            void logActivity(user.uid, 'export', `Export ${format.toUpperCase()} : ${title}`, category, docMeta?.id || '');
          }
        }}
      />
    </div>
  );
}
