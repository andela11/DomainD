import { AlertTriangle } from 'lucide-react';
import {
  getAcademicDesignMeta,
  getInstitutionInitials,
  type AcademicColorPalette,
  type AcademicDesignId,
  type AcademicDocumentMeta,
} from '../lib/academicThemes.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';

interface AcademicDesignThumbnailProps {
  design: AcademicDesignId;
  palette: AcademicColorPalette;
  active: boolean;
}

export function AcademicDesignThumbnail({
  design,
  palette,
  active,
}: AcademicDesignThumbnailProps) {
  const frameClass = `w-full aspect-[210/297] rounded-md overflow-hidden border bg-white transition-all relative ${
    active
      ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25 shadow-sm'
      : 'border-slate-200 group-hover:border-slate-400'
  }`;

  if (design === 'universite') {
    return (
      <div className={frameClass}>
        <div className="h-[18%] w-full" style={{ backgroundColor: palette.primary }} />
        <div className="h-[2%] w-full" style={{ backgroundColor: palette.accent }} />
        <div className="p-2 flex flex-col items-center justify-between h-[80%] text-center">
          <div
            className="w-4 h-4 rounded-sm mt-1"
            style={{ backgroundColor: palette.softBg, border: `1px solid ${palette.accent}55` }}
          />
          <div className="w-full space-y-1">
            <div className="h-1.5 w-4/5 mx-auto rounded-xs" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-3/5 mx-auto rounded-xs bg-slate-300" />
            <div className="h-0.5 w-1/3 mx-auto rounded-xs" style={{ backgroundColor: palette.accent }} />
          </div>
          <div className="w-full border border-slate-200 rounded-xs p-1 space-y-0.5">
            <div className="h-0.5 w-full bg-slate-200" />
            <div className="h-0.5 w-2/3 bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (design === 'lmd_classique') {
    return (
      <div className={frameClass}>
        <div className="absolute inset-1.5 border border-double rounded-xs" style={{ borderColor: palette.primary }} />
        <div className="h-full p-3 flex flex-col items-center justify-between text-center">
          <div className="w-2/3 h-1 rounded-xs bg-slate-300 mt-1" />
          <div className="w-full space-y-1.5">
            <div className="h-0.5 w-1/2 mx-auto" style={{ backgroundColor: palette.accent }} />
            <div className="h-1.5 w-5/6 mx-auto rounded-xs" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-2/3 mx-auto rounded-xs bg-slate-400" />
            <div className="h-0.5 w-1/2 mx-auto" style={{ backgroundColor: palette.accent }} />
          </div>
          <div className="w-3/4 space-y-0.5 mb-1">
            <div className="h-0.5 w-full bg-slate-200" />
            <div className="h-0.5 w-2/3 mx-auto bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (design === 'moderne_rapport') {
    return (
      <div className={`${frameClass} flex`}>
        <div className="w-[24%] h-full shrink-0 flex flex-col items-center pt-2 gap-1.5" style={{ backgroundColor: palette.primary }}>
          <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: palette.accent }} />
          <div className="w-2/3 h-0.5 rounded-xs bg-white/40 mt-auto mb-2" />
        </div>
        <div className="flex-1 p-2 flex flex-col justify-between">
          <div className="space-y-1 mt-3">
            <div className="h-1 w-1/2 rounded-xs" style={{ backgroundColor: palette.accent }} />
            <div className="h-2 w-full rounded-xs" style={{ backgroundColor: palette.primary }} />
            <div className="h-1.5 w-4/5 rounded-xs" style={{ backgroundColor: palette.primary, opacity: 0.7 }} />
          </div>
          <div className="space-y-1 p-1 rounded-xs" style={{ backgroundColor: palette.softBg }}>
            <div className="h-0.5 w-full bg-slate-300" />
            <div className="h-0.5 w-3/4 bg-slate-300" />
            <div className="h-0.5 w-1/2 bg-slate-300" />
          </div>
        </div>
      </div>
    );
  }

  if (design === 'editorial_recherche') {
    return (
      <div className={frameClass}>
        <div className="p-2.5 h-full flex flex-col justify-between">
          <div className="space-y-1">
            <div className="h-0.5 w-full" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-2/5 rounded-xs" style={{ backgroundColor: palette.accent }} />
          </div>
          <div className="space-y-1.5 my-auto">
            <div className="h-2 w-full rounded-xs" style={{ backgroundColor: palette.primary }} />
            <div className="h-2 w-3/4 rounded-xs" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-5/6 rounded-xs bg-slate-300 mt-1" />
          </div>
          <div className="space-y-1 border-t pt-1.5" style={{ borderColor: `${palette.accent}55` }}>
            <div className="h-0.5 w-3/4 bg-slate-300" />
            <div className="h-0.5 w-1/2 bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (design === 'prestige_soutenance') {
    return (
      <div className={frameClass} style={{ backgroundColor: palette.primary }}>
        <div className="p-2.5 h-full flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-3 h-3 rounded-xs" style={{ backgroundColor: palette.accent }} />
            <div className="w-6 h-0.5 bg-white/30" />
          </div>
          <div className="space-y-1.5">
            <div className="h-0.5 w-8" style={{ backgroundColor: palette.accent }} />
            <div className="h-2 w-full rounded-xs bg-white" />
            <div className="h-1.5 w-4/5 rounded-xs bg-white/75" />
          </div>
          <div className="space-y-1 border-t border-white/15 pt-1.5">
            <div className="h-0.5 w-2/3 bg-white/50" />
            <div className="h-0.5 w-1/2 bg-white/30" />
          </div>
        </div>
      </div>
    );
  }

  // epure_synthese
  return (
    <div className={frameClass}>
      <div className="p-2.5 h-full flex flex-col justify-between">
        <div className="flex items-start gap-1.5 mt-2">
          <div className="w-1 h-8 rounded-full shrink-0" style={{ backgroundColor: palette.accent }} />
          <div className="flex-1 space-y-1">
            <div className="h-0.5 w-1/2 rounded-xs" style={{ backgroundColor: palette.accent }} />
            <div className="h-2 w-full rounded-xs" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-3/4 rounded-xs bg-slate-300" />
          </div>
        </div>
        <div className="space-y-1">
          <div className="h-0.5 w-full bg-slate-200" />
          <div className="h-0.5 w-5/6 bg-slate-200" />
          <div className="h-0.5 w-2/3 bg-slate-200" />
        </div>
      </div>
    </div>
  );
}

interface AcademicTemplatePreviewProps {
  meta: AcademicDocumentMeta;
  design: AcademicDesignId;
  palette: AcademicColorPalette;
  outline: string[];
  contentHtml?: string;
  verificationWarnings?: string[];
}

function LogoBadge({
  logoDataUrl,
  institution,
  primary,
  accent,
  inverted = false,
}: {
  logoDataUrl?: string;
  institution: string;
  primary: string;
  accent: string;
  inverted?: boolean;
}) {
  if (logoDataUrl) {
    return (
      <img
        src={logoDataUrl}
        alt={institution || 'Logo établissement'}
        className="w-12 h-12 rounded-md object-contain bg-white p-1 border border-slate-200/70 shrink-0"
      />
    );
  }
  return (
    <div
      className="w-11 h-11 rounded-md flex items-center justify-center font-display text-sm font-bold tracking-wider shrink-0"
      style={{
        backgroundColor: inverted ? accent : `${accent}18`,
        color: inverted ? '#FFFFFF' : primary,
        border: inverted ? 'none' : `1px solid ${accent}40`,
      }}
    >
      {getInstitutionInitials(institution)}
    </div>
  );
}

function MetadataTable({
  meta,
  accent,
  primary,
  inverted = false,
}: {
  meta: AcademicDocumentMeta;
  accent: string;
  primary: string;
  inverted?: boolean;
}) {
  const rows = [
    { label: 'Présenté par', value: meta.authorName || '[Nom et prénom]' },
    ...(meta.supervisor ? [{ label: 'Sous la direction de', value: meta.supervisor }] : []),
    { label: 'Niveau / Filière', value: meta.academicLevel || '[À préciser]' },
    { label: 'Année académique', value: meta.academicYear || '2025 – 2026' },
    { label: 'Norme de citation', value: meta.citationStyle || 'APA' },
  ];

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[11px] rounded-lg p-3.5"
      style={{
        backgroundColor: inverted ? 'rgba(255,255,255,0.08)' : '#F8FAFC',
        border: inverted ? '1px solid rgba(255,255,255,0.16)' : `1px solid ${accent}25`,
      }}
    >
      {rows.map((r) => (
        <div key={r.label}>
          <span
            className="block text-[9.5px] uppercase tracking-wider font-semibold"
            style={{ color: inverted ? 'rgba(255,255,255,0.65)' : accent }}
          >
            {r.label}
          </span>
          <span
            className="font-medium"
            style={{ color: inverted ? '#FFFFFF' : primary }}
          >
            {r.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AcademicTemplatePreview({
  meta,
  design,
  palette,
  outline,
  contentHtml,
  verificationWarnings = [],
}: AcademicTemplatePreviewProps) {
  const designMeta = getAcademicDesignMeta(design);
  const titleText = meta.title.trim() || 'Titre de votre document académique';
  const institutionText = meta.institution.trim() || 'Établissement / Université';
  const serifClass = designMeta.usesSerif ? 'font-serif' : '';

  const renderCover = () => {
    if (design === 'universite') {
      return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="px-6 py-4 text-white flex items-center justify-between gap-4" style={{ backgroundColor: palette.primary }}>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-widest font-semibold" style={{ color: palette.mutedText }}>
                {institutionText}
              </p>
              <p className="text-xs font-medium mt-0.5">{meta.docTypeLabel}</p>
            </div>
            <LogoBadge
              logoDataUrl={meta.logoDataUrl}
              institution={institutionText}
              primary={palette.primary}
              accent={palette.accent}
              inverted
            />
          </div>
          <div className="h-1.5 w-full" style={{ backgroundColor: palette.accent }} />
          <div className="p-8 sm:p-10 space-y-6">
            <div className="border-y border-slate-200 py-7 text-center space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette.accent }}>
                {meta.docTypeLabel}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight" style={{ color: palette.primary }}>
                {titleText}
              </h3>
              {meta.problemStatement && (
                <p className="text-xs text-slate-600 max-w-xl mx-auto leading-relaxed">
                  {meta.problemStatement}
                </p>
              )}
            </div>
            <MetadataTable meta={meta} accent={palette.accent} primary={palette.primary} />
          </div>
        </div>
      );
    }

    if (design === 'lmd_classique') {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs">
          <div
            className="border-2 border-double rounded-lg p-7 sm:p-10 text-center space-y-6 font-serif"
            style={{ borderColor: palette.primary }}
          >
            <div className="flex flex-col items-center gap-2">
              <LogoBadge
                logoDataUrl={meta.logoDataUrl}
                institution={institutionText}
                primary={palette.primary}
                accent={palette.accent}
              />
              <p className="text-xs uppercase tracking-[0.18em] font-semibold" style={{ color: palette.primary }}>
                {institutionText}
              </p>
              <p className="text-[11px] italic text-slate-600">{meta.academicLevel || 'Cycle LMD'}</p>
            </div>

            <div className="py-5 space-y-3">
              <div className="h-px w-24 mx-auto" style={{ backgroundColor: palette.accent }} />
              <p className="text-[11px] uppercase tracking-[0.2em]" style={{ color: palette.accent }}>
                {meta.docTypeLabel}
              </p>
              <h3 className="text-2xl sm:text-3xl font-bold leading-snug" style={{ color: palette.primary }}>
                {titleText}
              </h3>
              <div className="h-px w-24 mx-auto" style={{ backgroundColor: palette.accent }} />
            </div>

            <div className="text-left font-sans">
              <MetadataTable meta={meta} accent={palette.accent} primary={palette.primary} />
            </div>
          </div>
        </div>
      );
    }

    if (design === 'moderne_rapport') {
      return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs flex flex-col sm:flex-row min-h-[290px]">
          <div
            className="sm:w-[30%] p-6 text-white flex flex-col justify-between gap-6 shrink-0"
            style={{ backgroundColor: palette.primary }}
          >
            <LogoBadge
              logoDataUrl={meta.logoDataUrl}
              institution={institutionText}
              primary={palette.primary}
              accent={palette.accent}
              inverted
            />
            <div className="space-y-3 text-xs">
              <div>
                <p className="text-[9.5px] uppercase tracking-wider" style={{ color: palette.mutedText }}>
                  Année
                </p>
                <p className="font-semibold">{meta.academicYear || '2025 – 2026'}</p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-wider" style={{ color: palette.mutedText }}>
                  Norme
                </p>
                <p className="font-semibold">{meta.citationStyle}</p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-wider" style={{ color: palette.mutedText }}>
                  Niveau
                </p>
                <p className="font-medium">{meta.academicLevel || '—'}</p>
              </div>
            </div>
          </div>

          <div className="flex-1 p-7 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span
                className="inline-block px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider rounded-sm"
                style={{ backgroundColor: palette.softBg, color: palette.accent }}
              >
                {meta.docTypeLabel}
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight" style={{ color: palette.primary }}>
                {titleText}
              </h3>
              <p className="text-xs font-medium text-slate-600">{institutionText}</p>
              {meta.problemStatement && (
                <p className="text-xs text-slate-500 leading-relaxed pt-1">{meta.problemStatement}</p>
              )}
            </div>
            <div className="border-t border-slate-200 pt-4 flex flex-wrap gap-x-8 gap-y-2 text-xs">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Auteur</span>
                <span className="font-semibold" style={{ color: palette.primary }}>
                  {meta.authorName || '[Nom et prénom]'}
                </span>
              </div>
              {meta.supervisor && (
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Encadreur</span>
                  <span className="font-semibold" style={{ color: palette.primary }}>
                    {meta.supervisor}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (design === 'editorial_recherche') {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-7 sm:p-10 shadow-xs space-y-6 font-serif">
          <div className="border-t-2 border-b border-slate-200 py-2.5 flex flex-wrap items-center justify-between gap-2 font-sans" style={{ borderTopColor: palette.primary }}>
            <span className="text-[10.5px] uppercase tracking-[0.16em] font-bold" style={{ color: palette.accent }}>
              {meta.docTypeLabel}
            </span>
            <span className="text-[11px] text-slate-500">{meta.academicYear || '2025 – 2026'}</span>
          </div>

          <div className="space-y-3 py-2">
            <p className="text-xs font-sans font-medium text-slate-500">{institutionText}</p>
            <h3 className="text-2xl sm:text-3xl font-bold leading-tight" style={{ color: palette.primary }}>
              {titleText}
            </h3>
            {meta.problemStatement && (
              <p className="text-sm italic text-slate-600 leading-relaxed max-w-2xl">
                « {meta.problemStatement} »
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 border-t pt-4 font-sans" style={{ borderColor: `${palette.accent}55` }}>
            <div className="text-xs space-y-0.5">
              <p className="font-bold" style={{ color: palette.primary }}>
                {meta.authorName || '[Nom et prénom]'}
              </p>
              <p className="text-slate-500">
                {[meta.academicLevel, meta.supervisor ? `Dir. : ${meta.supervisor}` : '', `Norme ${meta.citationStyle}`]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <LogoBadge
              logoDataUrl={meta.logoDataUrl}
              institution={institutionText}
              primary={palette.primary}
              accent={palette.accent}
            />
          </div>
        </div>
      );
    }

    if (design === 'prestige_soutenance') {
      return (
        <div
          className="rounded-xl p-8 sm:p-10 text-white shadow-xs space-y-7 relative overflow-hidden"
          style={{ backgroundColor: palette.primary }}
        >
          <div className="flex items-center justify-between gap-4">
            <LogoBadge
              logoDataUrl={meta.logoDataUrl}
              institution={institutionText}
              primary={palette.primary}
              accent={palette.accent}
              inverted
            />
            <span className="text-[11px] uppercase tracking-widest font-medium" style={{ color: palette.mutedText }}>
              {institutionText}
            </span>
          </div>

          <div className="space-y-3 py-3">
            <div className="w-12 h-1 rounded-full" style={{ backgroundColor: palette.accent }} />
            <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: palette.mutedText }}>
              {meta.docTypeLabel}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
              {titleText}
            </h3>
            {meta.problemStatement && (
              <p className="text-xs text-white/75 max-w-xl leading-relaxed">{meta.problemStatement}</p>
            )}
          </div>

          <MetadataTable meta={meta} accent={palette.accent} primary={palette.primary} inverted />
        </div>
      );
    }

    // epure_synthese
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-xs space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-1.5 rounded-full self-stretch shrink-0" style={{ backgroundColor: palette.accent }} />
          <div className="space-y-2 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette.accent }}>
              {meta.docTypeLabel} · {institutionText}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight" style={{ color: palette.primary }}>
              {titleText}
            </h3>
            {meta.problemStatement && (
              <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">{meta.problemStatement}</p>
            )}
          </div>
          <LogoBadge
            logoDataUrl={meta.logoDataUrl}
            institution={institutionText}
            primary={palette.primary}
            accent={palette.accent}
          />
        </div>
        <MetadataTable meta={meta} accent={palette.accent} primary={palette.primary} />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Page 1: Cover Preview */}
      {renderCover()}

      {/* Verification warnings */}
      {verificationWarnings.length > 0 && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <p className="font-semibold flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Vérification bibliographique et factuelle requise
          </p>
          <ul className="space-y-1">
            {verificationWarnings.map((w, i) => (
              <li key={i}>— {w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Page 2: Outline / Sommaire */}
      {outline.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b" style={{ borderColor: `${palette.accent}35` }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: palette.accent }} />
            <h4 className={`text-sm font-bold uppercase tracking-wider ${serifClass}`} style={{ color: palette.primary }}>
              Sommaire / Plan structuré
            </h4>
          </div>
          <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside">
            {outline.map((item, i) => (
              <li key={i} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Body Content */}
      {contentHtml ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div
            className="px-6 py-2.5 text-[10.5px] flex items-center justify-between border-b"
            style={{ backgroundColor: palette.softBg, borderColor: `${palette.accent}25`, color: palette.primary }}
          >
            <span className="font-semibold truncate">{titleText}</span>
            <span className="shrink-0 opacity-75">{meta.docTypeLabel}</span>
          </div>
          <div
            className={`p-7 sm:p-9 doc-editor-content text-sm ${serifClass} [&_h1]:text-[color:var(--doc-primary)] [&_h2]:text-[color:var(--doc-primary)] [&_h2]:border-b [&_h2]:border-slate-200 [&_h2]:pb-1 [&_h3]:text-[color:var(--doc-accent)] [&_blockquote]:border-l-4 [&_blockquote]:border-l-[color:var(--doc-accent)]`}
            style={{
              ['--doc-primary' as string]: palette.primary,
              ['--doc-accent' as string]: palette.accent,
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(contentHtml) }}
          />
          <div className="px-6 py-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
            <span>{institutionText}</span>
            <span className="tabular-nums">Design : {designMeta.name} · Export PDF A4 paginé</span>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center">
          <p className="font-display text-sm font-semibold text-[#0A1128]">
            Aperçu de votre page de garde « {designMeta.name} »
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Renseignez votre sujet puis cliquez sur « Générer la structure académique » pour remplir automatiquement le sommaire et le corps du document avec cette mise en page.
          </p>
        </div>
      )}
    </div>
  );
}
