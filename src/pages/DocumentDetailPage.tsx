import { ArrowLeft, Download, History, Loader2, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { exportAsDocx, exportAsPdf, exportAsTxt } from '../lib/exporters.ts';
import { deleteDocument, getDocumentById, listDocumentVersions, logActivity } from '../lib/firestoreService.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';
import { CATEGORY_LABELS, STATUS_LABELS, type DocumentRecord, type DocumentVersion } from '../types/documind.ts';

interface DocumentDetailPageProps {
  documentId: string | null;
  onBack: () => void;
  onOpenEditor: (documentId: string) => void;
}

export function DocumentDetailPage({ documentId, onBack, onOpenEditor }: DocumentDetailPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [doc, setDoc] = useState<DocumentRecord | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!documentId || !user) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([getDocumentById(documentId), listDocumentVersions(documentId, user.uid)])
      .then(([d, v]) => {
        if (!cancelled) {
          setDoc(d);
          setVersions(v);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Erreur lors du chargement.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, user]);

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" /> Chargement du document…
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <p className="text-sm text-red-600">{error || 'Document introuvable.'}</p>
        <button onClick={onBack} className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer">
          Retour à la bibliothèque
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0A1128] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour à la bibliothèque
          </button>
          <h2 className="font-display text-2xl font-bold text-[#0A1128]">{doc.title}</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {CATEGORY_LABELS[doc.category]} · {STATUS_LABELS[doc.status]} · {doc.wordCount} mots · Version {doc.versionCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A1128] hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Aperçu &amp; export
          </button>
          <button
            type="button"
            onClick={() => exportAsPdf(doc.title, doc.contentHtml)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            PDF
          </button>
          <button
            type="button"
            onClick={() => void exportAsDocx(doc.title, doc.contentHtml)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            DOCX
          </button>
          <button
            type="button"
            onClick={() => exportAsTxt(doc.title, doc.contentHtml)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            TXT
          </button>
          <button
            type="button"
            onClick={() => onOpenEditor(doc.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" /> Modifier dans l’éditeur
          </button>
          {confirmDelete ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await deleteDocument(doc.id);
                  showToast('Document supprimé.', 'success');
                  onBack();
                }}
                className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Confirmer
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-2 text-xs text-slate-600 border border-slate-200 rounded-lg bg-white cursor-pointer"
              >
                Annuler
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="p-2 text-slate-400 hover:text-red-600 border border-slate-200 rounded-lg bg-white cursor-pointer"
              title="Supprimer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
          <div
            className="doc-editor-content text-[15px]"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(doc.contentHtml) }}
          />
        </div>

        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#2563EB]" />
            <h3 className="font-display text-sm font-bold text-[#0A1128]">Historique des versions</h3>
          </div>
          {versions.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune version archivée.</p>
          ) : (
            <div className="space-y-3">
              {versions.map((v) => (
                <div key={v.id} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <p className="text-xs font-semibold text-[#0A1128]">
                    Version {v.versionNumber} — {v.summary}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {v.createdAt?.toDate ? v.createdAt.toDate().toLocaleString('fr-FR') : 'Récent'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
      <ExportPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={doc.title}
        html={doc.contentHtml}
        onExported={(format) => {
          if (user) {
            void logActivity(user.uid, 'export', `Export ${format.toUpperCase()} : ${doc.title}`, doc.category, doc.id);
          }
        }}
      />
    </div>
  );
}
