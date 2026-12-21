import { useMemo, useState } from 'react';
import { Download, FileText, FileType2, Loader2, X } from 'lucide-react';
import { useToast } from '../contexts/ToastContext.tsx';
import { downloadServerExport } from '../lib/apiClient.ts';
import { exportAsDocx, exportAsPdf, exportAsTxt, triggerDownload } from '../lib/exporters.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';

interface ExportPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  html: string;
  onExported?: (format: 'pdf' | 'docx' | 'txt') => void;
}

export function ExportPreviewModal({
  open,
  onClose,
  title,
  html,
  onExported,
}: ExportPreviewModalProps) {
  const { showToast } = useToast();
  const [margin, setMargin] = useState<'normal' | 'narrow' | 'wide'>('normal');
  const [fontFamily, setFontFamily] = useState<'sans' | 'serif'>('sans');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | 'txt' | null>(null);

  const safeHtml = useMemo(() => sanitizeHtml(html || '<p></p>'), [html]);

  if (!open) return null;

  const paddingClass =
    margin === 'narrow' ? 'p-6 sm:p-8' : margin === 'wide' ? 'p-10 sm:p-16' : 'p-8 sm:p-12';
  const fontClass = fontFamily === 'serif' ? 'font-serif' : 'font-sans';

  const handleServerExport = async (format: 'pdf' | 'docx') => {
    setExporting(format);
    try {
      const { blob, filename } = await downloadServerExport(format, {
        title: title || 'Document DOCUMIND AI',
        html: safeHtml,
        margin,
        fontFamily,
        includeHeader,
        includePageNumbers,
      });
      triggerDownload(blob, filename);
      showToast(`Export ${format.toUpperCase()} généré côté serveur avec succès.`, 'success');
      onExported?.(format);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur export serveur.';
      showToast(`${message} Tentative d’export local de secours.`, 'warning');
      try {
        if (format === 'pdf') {
          exportAsPdf(title || 'Document DOCUMIND AI', safeHtml);
        } else {
          await exportAsDocx(title || 'Document DOCUMIND AI', safeHtml);
        }
        onExported?.(format);
      } catch {
        showToast(`Échec de l’export ${format.toUpperCase()}.`, 'error');
      }
    } finally {
      setExporting(null);
    }
  };

  const handleTxtExport = () => {
    setExporting('txt');
    try {
      exportAsTxt(title || 'Document DOCUMIND AI', safeHtml);
      showToast('Export texte (.txt) téléchargé.', 'success');
      onExported?.('txt');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Aperçu avant exportation"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0A1128]">
              Aperçu avant exportation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vérifiez la mise en page A4, les marges et la typographie avant le téléchargement serveur.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Fermer l’aperçu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Controls sidebar */}
          <div className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-5 space-y-5 overflow-y-auto">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Marges du document
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'narrow', label: 'Étroites' },
                    { id: 'normal', label: 'Normales' },
                    { id: 'wide', label: 'Larges' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMargin(opt.id)}
                    className={`px-2 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      margin === opt.id
                        ? 'bg-[#0A1128] text-white border-[#0A1128]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Police
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFontFamily('sans')}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    fontFamily === 'sans'
                      ? 'bg-[#0A1128] text-white border-[#0A1128]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Sans-serif
                </button>
                <button
                  type="button"
                  onClick={() => setFontFamily('serif')}
                  className={`px-3 py-2 rounded-lg text-xs font-medium font-serif border transition-colors ${
                    fontFamily === 'serif'
                      ? 'bg-[#0A1128] text-white border-[#0A1128]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Serif académique
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeHeader}
                  onChange={(e) => setIncludeHeader(e.target.checked)}
                  className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                En-tête avec le titre
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePageNumbers}
                  onChange={(e) => setIncludePageNumbers(e.target.checked)}
                  className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                Pied de page & pagination
              </label>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleServerExport('pdf')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-60"
              >
                {exporting === 'pdf' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Télécharger en PDF
              </button>

              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleServerExport('docx')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A1128] hover:bg-slate-800 text-white text-sm font-medium transition-colors disabled:opacity-60"
              >
                {exporting === 'docx' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileType2 className="h-4 w-4" />
                )}
                Télécharger en DOCX (Word)
              </button>

              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleTxtExport}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors disabled:opacity-60"
              >
                <FileText className="h-3.5 w-3.5" />
                Exporter en texte brut (.txt)
              </button>
            </div>
          </div>

          {/* A4 Preview canvas */}
          <div className="flex-1 bg-slate-200/70 p-4 sm:p-8 overflow-y-auto flex justify-center">
            <div
              className={`bg-white w-full max-w-[794px] min-h-[960px] shadow-md rounded-xs flex flex-col ${paddingClass} ${fontClass}`}
            >
              {includeHeader && (
                <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-100 pb-2 mb-5">
                  <span className="truncate max-w-[70%]">{title || 'Document DOCUMIND AI'}</span>
                  <span>A4</span>
                </div>
              )}

              <div className="h-1 w-full bg-[#0A1128] mb-5" />
              <h1 className="text-xl sm:text-2xl font-bold text-[#0A1128] mb-6 leading-tight">
                {title || 'Document DOCUMIND AI'}
              </h1>

              <div
                className="flex-1 prose prose-slate max-w-none text-[14px] leading-relaxed [&_h1]:text-lg [&_h1]:font-bold [&_h1]:text-[#0A1128] [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[#1D4ED8] [&_h2]:mt-5 [&_h3]:text-sm [&_h3]:font-semibold [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-2 [&_blockquote]:bg-slate-50 [&_blockquote]:border [&_blockquote]:border-slate-200 [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                dangerouslySetInnerHTML={{ __html: safeHtml }}
              />

              {includePageNumbers && (
                <div className="mt-10 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>DOCUMIND AI</span>
                  <span>Page 1 / 1</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
