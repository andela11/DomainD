import { FilePlus2, FileUp, Loader2, Send, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { postAiJson, uploadAndExtractFile, type ExtractedFileResponse } from '../lib/apiClient.ts';
import {
  addAssistantMessage,
  createAssistantSession,
  createDocument,
  listAssistantMessages,
  listAssistantSessions,
  logActivity,
  logAIRequest,
  logUploadedFile,
} from '../lib/firestoreService.ts';
import type { AssistantMessage, AssistantSession } from '../types/documind.ts';

interface AssistantPageProps {
  onOpenEditor: (documentId: string) => void;
}

const QUICK_ACTIONS = [
  { id: 'summarize', label: 'Résumer', prompt: 'Fais un résumé clair et structuré de ce document.' },
  { id: 'extract', label: 'Extraire les infos clés', prompt: 'Extrais toutes les informations importantes (dates, montants, acteurs, obligations, faits clés).' },
  { id: 'correct', label: 'Corriger le texte', prompt: 'Corrige toutes les fautes d’orthographe, de grammaire et de ponctuation du texte.' },
  { id: 'rephrase', label: 'Reformuler', prompt: 'Reformule ce contenu dans un français professionnel et fluide.' },
  { id: 'translate_en', label: 'Traduire (EN)', prompt: 'Traduis fidèlement ce document en anglais professionnel.' },
  { id: 'translate_fr', label: 'Traduire (FR)', prompt: 'Traduis fidèlement ce document en français professionnel.' },
  { id: 'simplify', label: 'Simplifier', prompt: 'Simplifie ce document pour qu’il soit facile à comprendre par un non-spécialiste.' },
  { id: 'compare', label: 'Comparer A et B', prompt: 'Compare le Document A et le Document B : points communs, différences majeures et éventuelles contradictions.' },
  { id: 'inconsistencies', label: 'Incohérences', prompt: 'Identifie toute incohérence interne, date contradictoire ou formulation ambiguë présente dans le document.' },
  { id: 'structure_notes', label: 'Structurer des notes', prompt: 'Transforme ces notes brutes en un document structuré avec titre, sections et plan d’action.' },
] as const;

export function AssistantPage({ onOpenEditor }: AssistantPageProps) {
  const { user, profile, isUnlimited, locale, recordAiUsage } = useAuth();
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<AssistantSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string; actionType: string }>>([]);

  const [primaryFile, setPrimaryFile] = useState<ExtractedFileResponse | null>(null);
  const [secondaryFile, setSecondaryFile] = useState<ExtractedFileResponse | null>(null);
  const [rawNotes, setRawNotes] = useState('');
  const [question, setQuestion] = useState('');

  const [uploadingA, setUploadingA] = useState(false);
  const [uploadingB, setUploadingB] = useState(false);
  const [dragOverSlot, setDragOverSlot] = useState<'A' | 'B' | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const formatSizeKo = (bytes?: number) => `${Math.max(0.1, (typeof bytes === 'number' && Number.isFinite(bytes) ? bytes : 0) / 1024).toFixed(1)} Ko`;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void listAssistantSessions(user.uid)
      .then((list) => {
        if (!cancelled) setSessions(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  const loadSession = async (session: AssistantSession) => {
    if (!user) return;
    setActiveSessionId(session.id);
    setPrimaryFile(
      session.sourceFileName
        ? {
            fileName: session.sourceFileName,
            fileType: (session.sourceFileType as 'pdf' | 'docx' | 'txt') || 'txt',
            extractedText: session.sourceTextExcerpt || '',
            mimeType: 'text/plain',
            sizeBytes: (session.sourceTextExcerpt || '').length,
          }
        : null,
    );
    setSecondaryFile(
      session.secondaryFileName
        ? {
            fileName: session.secondaryFileName,
            fileType: 'txt',
            extractedText: session.secondaryTextExcerpt || '',
            mimeType: 'text/plain',
            sizeBytes: (session.secondaryTextExcerpt || '').length,
          }
        : null,
    );
    try {
      const msgs: AssistantMessage[] = await listAssistantMessages(session.id, user.uid);
      setMessages(msgs.map((m) => ({ role: m.role, content: m.content, actionType: m.actionType })));
    } catch {
      setMessages([]);
    }
  };

  const processFile = async (file: File, slot: 'A' | 'B') => {
    setError('');
    if (slot === 'A') setUploadingA(true);
    else setUploadingB(true);
    try {
      const extracted = await uploadAndExtractFile(file);
      const safeFileType = (extracted.fileType || 'txt') as 'pdf' | 'docx' | 'txt';
      const normalizedFile: ExtractedFileResponse = {
        ...extracted,
        fileName: extracted.fileName || file.name,
        fileType: safeFileType,
        extractedText: extracted.extractedText || '',
        sizeBytes: typeof extracted.sizeBytes === 'number' && Number.isFinite(extracted.sizeBytes) ? extracted.sizeBytes : file.size,
      };
      if (user) {
        void logUploadedFile({
          ownerId: user.uid,
          fileName: normalizedFile.fileName,
          fileType: normalizedFile.fileType,
          sizeBytes: normalizedFile.sizeBytes,
          purpose: slot === 'B' ? 'comparison' : 'assistant',
        });
      }
      if (slot === 'A') {
        setPrimaryFile(normalizedFile);
        setActiveSessionId(null);
        setMessages([]);
      } else {
        setSecondaryFile(normalizedFile);
      }
      showToast(
        `Document ${slot} importé : « ${normalizedFile.fileName} » (${(normalizedFile.fileType || 'txt').toUpperCase()} · ${formatSizeKo(normalizedFile.sizeBytes)}).`,
        'success',
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur d’importation du fichier.';
      setError(message);
      showToast(message, 'error');
    } finally {
      if (slot === 'A') setUploadingA(false);
      else setUploadingB(false);
    }
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>, slot: 'A' | 'B') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await processFile(file, slot);
    } finally {
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>, slot: 'A' | 'B') => {
    e.preventDefault();
    setDragOverSlot(null);
    if ((slot === 'A' && uploadingA) || (slot === 'B' && uploadingB)) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file, slot);
  };

  const sendPrompt = async (action: string, textToSend: string) => {
    if (!user || !textToSend.trim()) return;
    if (!isUnlimited && profile && profile.aiUsedThisMonth >= profile.aiQuotaLimit) {
      const msg = 'Votre quota mensuel de requêtes IA est atteint. Passez à une offre supérieure depuis la page Tarifs.';
      setError(msg);
      showToast(msg, 'warning');
      void logAIRequest({
        ownerId: user.uid,
        operationType: 'assistant',
        provider: 'gemini',
        model: 'gemini-helium',
        status: 'quota_blocked',
        estimatedCostFcfa: 0,
        errorMessage: 'Quota mensuel atteint',
      });
      return;
    }

    setError('');

    const hasSourceContent =
      Boolean(primaryFile?.base64Pdf) ||
      Boolean(primaryFile && primaryFile.fileType !== 'pdf' && (primaryFile.extractedText || '').trim()) ||
      Boolean(secondaryFile?.base64Pdf) ||
      Boolean(secondaryFile && secondaryFile.fileType !== 'pdf' && (secondaryFile.extractedText || '').trim()) ||
      Boolean(rawNotes.trim());

    if (primaryFile?.fileType === 'pdf' && !primaryFile.base64Pdf) {
      const msg =
        'Ce PDF provient d’une session précédente : veuillez le réimporter dans « Document A » pour l’analyser à nouveau.';
      setError(msg);
      showToast(msg, 'warning');
      return;
    }

    if (action !== 'question' && !hasSourceContent) {
      const msg = 'Importez d’abord un document (PDF, DOCX, TXT) ou collez du texte avant de lancer cette action.';
      setError(msg);
      showToast(msg, 'warning');
      return;
    }

    setSending(true);
    const previousMessages = messages;
    const nextUserMsg = { role: 'user' as const, content: textToSend.trim(), actionType: action };
    setMessages((prev) => [...prev, nextUserMsg]);
    setQuestion('');

    try {
      const docText = primaryFile?.extractedText || rawNotes.trim();
      const res = await postAiJson<{ answer: string; provider?: string; model?: string }>('/api/ai/assistant', {
        language: locale,
        action,
        question: textToSend.trim().slice(0, 6000),
        documentText: primaryFile?.fileType === 'pdf' ? '' : docText.slice(0, 60000),
        documentName: (primaryFile?.fileName || 'Document A').slice(0, 200),
        pdfBase64: primaryFile?.base64Pdf,
        secondaryDocumentText:
          secondaryFile?.fileType === 'pdf' ? '' : (secondaryFile?.extractedText || '').slice(0, 60000),
        secondaryDocumentName: (secondaryFile?.fileName || 'Document B').slice(0, 200),
        secondaryPdfBase64: secondaryFile?.base64Pdf,
        history: previousMessages.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })),
      });

      if (!res?.answer || !res.answer.trim()) {
        throw new Error('Le service IA n’a renvoyé aucune réponse exploitable. Veuillez réessayer.');
      }

      const nextAssistantMsg = { role: 'assistant' as const, content: res.answer, actionType: action };
      setMessages((prev) => [...prev, nextAssistantMsg]);

      // Persist session & history non-blockingly so a transient Firestore error never discards the AI result
      try {
        let sid = activeSessionId;
        let currentMsgCount = previousMessages.length;
        if (!sid) {
          sid = await createAssistantSession({
            ownerId: user.uid,
            title: primaryFile?.fileName || textToSend.trim().slice(0, 60),
            sourceFileName: primaryFile?.fileName || (rawNotes.trim() ? 'Notes saisies' : ''),
            sourceFileType: primaryFile?.fileType || 'txt',
            sourceTextExcerpt: docText.slice(0, 60000),
            secondaryFileName: secondaryFile?.fileName || '',
            secondaryTextExcerpt: secondaryFile?.extractedText?.slice(0, 40000) || '',
          });
          setActiveSessionId(sid);
          currentMsgCount = 0;
        }
        await addAssistantMessage({
          sessionId: sid,
          ownerId: user.uid,
          role: 'user',
          content: nextUserMsg.content,
          actionType: action,
          currentCount: currentMsgCount,
        });
        await addAssistantMessage({
          sessionId: sid,
          ownerId: user.uid,
          role: 'assistant',
          content: nextAssistantMsg.content,
          actionType: action,
          currentCount: currentMsgCount + 1,
        });
        await recordAiUsage();
        await logActivity(user.uid, 'ai_generation', `Assistant IA : ${primaryFile?.fileName || 'Analyse'}`, 'assistant', '');
        void logAIRequest({
          ownerId: user.uid,
          operationType: 'assistant',
          provider: res.provider || 'gemini',
          model: res.model || 'gemini-3.5-flash-lite',
          status: 'succeeded',
          estimatedCostFcfa: 3,
        });
        const refreshed = await listAssistantSessions(user.uid);
        setSessions(refreshed);
      } catch (persistErr) {
        console.warn('Assistant history persistence warning:', persistErr);
      }
    } catch (err) {
      setMessages(previousMessages);
      const message = err instanceof Error ? err.message : 'Erreur lors de l’analyse documentaire.';
      setError(message);
      showToast(message, 'error');
      void logAIRequest({
        ownerId: user.uid,
        operationType: 'assistant',
        provider: 'gemini',
        model: 'gemini-helium',
        status: 'failed',
        estimatedCostFcfa: 0,
        errorMessage: message,
      });
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim() || sending) return;
    void sendPrompt('question', question);
  };

  const saveAnswerAsDocument = async (content: string) => {
    if (!user) return;
    const html = content
      .split('\n\n')
      .map((block) => `<p>${block.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>')}</p>`)
      .join('\n');
    const id = await createDocument({
      ownerId: user.uid,
      title: `Analyse — ${primaryFile?.fileName || 'Notes structurées'}`,
      category: 'note',
      language: locale,
      status: 'draft',
      contentHtml: html,
      versionSummary: 'Créé depuis l’assistant documentaire IA',
    });
    onOpenEditor(id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1128]">Assistant documentaire IA</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Importez un fichier PDF, DOCX, TXT, MD, CSV ou JSON. Les réponses s’appuient strictement sur le contenu fourni.
        </p>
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Files & History */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0A1128]">Documents sources</h3>

            <div className="space-y-2">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploadingA) setDragOverSlot('A');
                }}
                onDragLeave={() => setDragOverSlot((prev) => (prev === 'A' ? null : prev))}
                onDrop={(e) => handleDrop(e, 'A')}
                className={`w-full py-3 px-4 border border-dashed rounded-lg transition-colors flex items-center justify-center gap-2 text-xs font-medium text-slate-700 ${
                  uploadingA
                    ? 'border-[#2563EB] bg-blue-50/60 opacity-80 cursor-wait'
                    : dragOverSlot === 'A'
                      ? 'border-[#2563EB] bg-blue-50 cursor-pointer'
                      : 'border-slate-300 hover:border-[#2563EB] hover:bg-blue-50/40 cursor-pointer'
                }`}
              >
                {uploadingA ? <Loader2 className="w-4 h-4 animate-spin text-[#2563EB] shrink-0" /> : <FileUp className="w-4 h-4 text-[#2563EB] shrink-0" />}
                <span className="truncate">
                  {uploadingA
                    ? 'Analyse du fichier en cours…'
                    : primaryFile
                      ? `${primaryFile.fileName}`
                      : 'Importer Document A (PDF, DOCX, TXT)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv,.json"
                  disabled={uploadingA}
                  onChange={(e) => handleUpload(e, 'A')}
                  className="hidden"
                />
              </label>
              {primaryFile && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="tabular-nums">
                    {(primaryFile.fileType || 'txt').toUpperCase()} · {formatSizeKo(primaryFile.sizeBytes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPrimaryFile(null);
                      setActiveSessionId(null);
                      setMessages([]);
                    }}
                    className="hover:text-red-600 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Retirer Document A
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploadingB) setDragOverSlot('B');
                }}
                onDragLeave={() => setDragOverSlot((prev) => (prev === 'B' ? null : prev))}
                onDrop={(e) => handleDrop(e, 'B')}
                className={`w-full py-2.5 px-4 border border-dashed rounded-lg transition-colors flex items-center justify-center gap-2 text-xs text-slate-600 ${
                  uploadingB
                    ? 'border-[#2563EB] bg-blue-50/60 opacity-80 cursor-wait'
                    : dragOverSlot === 'B'
                      ? 'border-[#2563EB] bg-blue-50 cursor-pointer'
                      : 'border-slate-200 hover:border-slate-400 cursor-pointer'
                }`}
              >
                {uploadingB ? <Loader2 className="w-4 h-4 animate-spin text-[#2563EB] shrink-0" /> : <FileUp className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">
                  {uploadingB
                    ? 'Analyse du fichier en cours…'
                    : secondaryFile
                      ? `${secondaryFile.fileName}`
                      : 'Ajouter Document B (pour comparer)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv,.json"
                  disabled={uploadingB}
                  onChange={(e) => handleUpload(e, 'B')}
                  className="hidden"
                />
              </label>
              {secondaryFile && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="tabular-nums">
                    {(secondaryFile.fileType || 'txt').toUpperCase()} · {formatSizeKo(secondaryFile.sizeBytes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSecondaryFile(null)}
                    className="hover:text-red-600 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Retirer Document B
                  </button>
                </div>
              )}
            </div>

            {!primaryFile && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ou collez directement un texte / des notes</label>
                <textarea
                  rows={4}
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  placeholder="Collez un texte brut ou des notes de réunion à analyser ou structurer…"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            )}
          </div>

          {/* Past sessions */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-sm font-bold text-[#0A1128] mb-3">Sessions récentes</h3>
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500">Aucune analyse enregistrée pour le moment.</p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => void loadSession(s)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      activeSessionId === s.id ? 'bg-blue-50 text-[#1D4ED8] font-medium' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <p className="truncate">{s.title}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                      {s.sourceFileName || 'Texte libre'} · {s.messageCount} messages
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick actions & Chat */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[580px]">
          <div className="p-4 border-b border-slate-200 flex flex-wrap gap-2">
            {QUICK_ACTIONS.map((act) => (
              <button
                key={act.id}
                type="button"
                disabled={sending || (act.id === 'compare' && !secondaryFile)}
                onClick={() => void sendPrompt(act.id, act.prompt)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {act.label}
              </button>
            ))}
          </div>

          <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[520px]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16">
                <p className="font-display text-base font-semibold text-[#0A1128]">Prêt à analyser vos documents</p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Importez un fichier PDF, DOCX ou TXT (ou collez vos notes), puis choisissez une action rapide ou posez votre question ci-dessous.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#0A1128] text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.role === 'assistant' && (
                    <button
                      onClick={() => void saveAnswerAsDocument(msg.content)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                    >
                      <FilePlus2 className="w-3 h-3" /> Enregistrer dans l’éditeur
                    </button>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                Analyse du contenu fourni en cours…
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 flex items-center gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Posez une question précise sur votre document…"
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg flex items-center gap-2 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" /> Envoyer
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
