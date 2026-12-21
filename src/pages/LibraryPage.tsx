import {
  Copy,
  Download,
  Eye,
  FilePlus2,
  FolderPlus,
  Loader2,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ExportPreviewModal } from '../components/ExportPreviewModal.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { exportAsDocx } from '../lib/exporters.ts';
import {
  createDocument,
  createFolder,
  deleteDocument,
  deleteFolder,
  listDocuments,
  listFolders,
  logActivity,
  updateDocument,
} from '../lib/firestoreService.ts';
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  type DocumentCategory,
  type DocumentRecord,
  type Folder,
} from '../types/documind.ts';

interface LibraryPageProps {
  onOpenEditor: (documentId: string) => void;
  onOpenDetail: (documentId: string) => void;
  onCreateBlankDoc: () => void;
}

export function LibraryPage({ onOpenEditor, onOpenDetail, onCreateBlankDoc }: LibraryPageProps) {
  const { user, locale } = useAuth();
  const { showToast } = useToast();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'title' | 'category'>('date');

  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadLibrary = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [d, f] = await Promise.all([listDocuments(user.uid, 100), listFolders(user.uid)]);
      setDocs(d);
      setFolders(f);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement de la bibliothèque.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs
      .filter((d) => {
        if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
        if (folderFilter !== 'all' && d.folderId !== folderFilter) return false;
        if (q && !d.title.toLowerCase().includes(q) && !d.plainText.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title, 'fr');
        if (sortBy === 'category') return a.category.localeCompare(b.category);
        const ta = a.updatedAt?.toMillis?.() ?? 0;
        const tb = b.updatedAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
  }, [docs, search, categoryFilter, folderFilter, sortBy]);

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !newFolderName.trim()) return;
    try {
      await createFolder(user.uid, newFolderName.trim(), 'blue');
      setNewFolderName('');
      setShowFolderForm(false);
      await loadLibrary();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer le dossier.');
    }
  };

  const handleDuplicate = async (doc: DocumentRecord) => {
    if (!user) return;
    try {
      await createDocument({
        ownerId: user.uid,
        folderId: doc.folderId,
        title: `${doc.title} (copie)`,
        category: doc.category,
        templateId: doc.templateId,
        language: doc.language ?? locale,
        status: 'draft',
        contentHtml: doc.contentHtml,
        versionSummary: 'Dupliqué depuis la bibliothèque',
      });
      await loadLibrary();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de dupliquer le document.');
    }
  };

  const handleRenameSubmit = async (doc: DocumentRecord) => {
    if (!user || !renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      await updateDocument(doc.id, user.uid, { title: renameValue.trim() }, false, doc.versionCount);
      setRenamingId(null);
      await loadLibrary();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de renommer le document.');
    }
  };

  const handleMoveToFolder = async (doc: DocumentRecord, nextFolderId: string) => {
    if (!user) return;
    try {
      await updateDocument(doc.id, user.uid, { folderId: nextFolderId }, false, doc.versionCount);
      await loadLibrary();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du classement.');
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await deleteDocument(docId);
      setDocs((prev) => prev.filter((d) => d.id !== docId));
      setConfirmDeleteId(null);
      showToast('Document supprimé.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer le document.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1128]">Bibliothèque de documents</h2>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            {docs.length} document{docs.length > 1 ? 's' : ''} · {folders.length} dossier{folders.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowFolderForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" /> Nouveau dossier
          </button>
          <button
            onClick={onCreateBlankDoc}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" /> Nouveau document
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      {showFolderForm && (
        <form onSubmit={handleCreateFolder} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Nom du dossier (ex. Candidatures 2026)"
            className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0A1128] rounded-lg cursor-pointer"
          >
            Créer le dossier
          </button>
        </form>
      )}

      {/* Search, filter & sort bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par titre ou contenu…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Toutes catégories</option>
          <option value="cv">CV professionnel</option>
          <option value="cover_letter">Lettre de motivation</option>
          <option value="academic">Document académique</option>
          <option value="professional">Document professionnel</option>
          <option value="note">Notes &amp; synthèse</option>
        </select>

        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Tous les dossiers</option>
          <option value="">Sans dossier</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'date' | 'title' | 'category')}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="date">Trier par date</option>
          <option value="title">Trier par titre</option>
          <option value="category">Trier par catégorie</option>
        </select>
      </div>

      {/* Folders Strip */}
      {folders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFolderFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
              folderFilter === 'all' ? 'bg-[#0A1128] text-white border-[#0A1128]' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            Tous
          </button>
          {folders.map((f) => (
            <div key={f.id} className="inline-flex items-center">
              <button
                onClick={() => setFolderFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-l-lg border cursor-pointer ${
                  folderFilter === f.id ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {f.name}
              </button>
              <button
                onClick={async () => {
                  await deleteFolder(f.id);
                  if (folderFilter === f.id) setFolderFilter('all');
                  await loadLibrary();
                }}
                className="px-2 py-1.5 text-xs bg-white border border-l-0 border-slate-200 rounded-r-lg text-slate-400 hover:text-red-600 cursor-pointer"
                title="Supprimer le dossier"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Documents Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" /> Chargement des documents…
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-base font-semibold text-[#0A1128]">Aucun document trouvé</p>
            <p className="text-xs text-slate-500 mt-1">
              Créez un document ou ajustez vos filtres de recherche.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Titre</th>
                  <th className="py-3 px-4">Catégorie</th>
                  <th className="py-3 px-4">Dossier</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Mots</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 max-w-[280px]">
                      {renamingId === doc.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleRenameSubmit(doc);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            autoFocus
                            className="px-2 py-1 text-xs border border-[#2563EB] rounded w-full"
                          />
                          <button
                            onClick={() => void handleRenameSubmit(doc)}
                            className="text-xs font-semibold text-[#2563EB] cursor-pointer"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => onOpenDetail(doc.id)}
                          className="text-left font-semibold text-[#0A1128] hover:text-[#2563EB] truncate block w-full cursor-pointer"
                        >
                          {doc.title}
                        </button>
                      )}
                      <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        v{doc.versionCount} · {doc.updatedAt?.toDate ? doc.updatedAt.toDate().toLocaleDateString('fr-FR') : 'Récent'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {CATEGORY_LABELS[doc.category]}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={doc.folderId || ''}
                        onChange={(e) => void handleMoveToFolder(doc, e.target.value)}
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white max-w-[150px]"
                      >
                        <option value="">Sans dossier</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {STATUS_LABELS[doc.status]}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 text-right tabular-nums">
                      {doc.wordCount}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onOpenDetail(doc.id)}
                          className="p-1.5 text-slate-500 hover:text-[#0A1128] cursor-pointer"
                          title="Détails & aperçu"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onOpenEditor(doc.id)}
                          className="p-1.5 text-slate-500 hover:text-[#2563EB] cursor-pointer"
                          title="Modifier dans l’éditeur"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setRenamingId(doc.id);
                            setRenameValue(doc.title);
                          }}
                          className="px-1.5 py-1 text-[11px] font-medium text-slate-500 hover:text-[#0A1128] cursor-pointer"
                          title="Renommer"
                        >
                          Ren.
                        </button>
                        <button
                          onClick={() => void handleDuplicate(doc)}
                          className="p-1.5 text-slate-500 hover:text-[#0A1128] cursor-pointer"
                          title="Dupliquer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="p-1.5 text-slate-500 hover:text-[#2563EB] cursor-pointer"
                          title="Aperçu & export PDF / DOCX"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void exportAsDocx(doc.title, doc.contentHtml)}
                          className="px-1.5 py-1 text-[11px] font-medium text-slate-500 hover:text-[#0A1128] cursor-pointer"
                          title="Télécharger Word rapide"
                        >
                          .docx
                        </button>
                        {confirmDeleteId === doc.id ? (
                          <div className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => void handleDelete(doc.id)}
                              className="px-2 py-1 text-[10px] font-semibold text-white bg-red-600 rounded cursor-pointer"
                            >
                              Oui
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-1 text-[10px] text-slate-600 border border-slate-200 rounded cursor-pointer"
                            >
                              Non
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(doc.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ExportPreviewModal
        open={previewDoc !== null}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || ''}
        html={previewDoc?.contentHtml || ''}
        onExported={(format) => {
          if (user && previewDoc) {
            void logActivity(
              user.uid,
              'export',
              `Export ${format.toUpperCase()} : ${previewDoc.title}`,
              previewDoc.category,
              previewDoc.id,
            );
          }
        }}
      />
    </div>
  );
}
