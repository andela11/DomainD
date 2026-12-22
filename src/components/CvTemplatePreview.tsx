import { Briefcase, GraduationCap, Mail, MapPin, Phone } from 'lucide-react';
import {
  getInitials,
  splitCommaItems,
  splitDescriptionLines,
  type CvColorPalette,
  type CvDesignId,
} from '../lib/cvThemes.ts';
import type { CvFormData } from '../types/documind.ts';

interface CvTemplatePreviewProps {
  form: CvFormData;
  design: CvDesignId;
  palette: CvColorPalette;
  photoDataUrl?: string;
}

function Avatar({
  photoDataUrl,
  fullName,
  sizeClass,
  bgColor,
  ringClass,
  roundedClass = 'rounded-full',
}: {
  photoDataUrl?: string;
  fullName: string;
  sizeClass: string;
  bgColor: string;
  ringClass?: string;
  roundedClass?: string;
}) {
  if (photoDataUrl) {
    return (
      <img
        src={photoDataUrl}
        alt={fullName || 'Portrait'}
        className={`${sizeClass} ${roundedClass} object-cover shrink-0 ${ringClass || ''}`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} ${roundedClass} shrink-0 flex items-center justify-center font-display font-bold text-white tracking-wider ${ringClass || ''}`}
      style={{ backgroundColor: bgColor }}
    >
      {getInitials(fullName)}
    </div>
  );
}

function ExperienceList({
  form,
  accent,
  primary,
  withTimeline = false,
}: {
  form: CvFormData;
  accent: string;
  primary: string;
  withTimeline?: boolean;
}) {
  const validExps = form.experiences.filter((e) => e.role || e.company || e.description);
  if (validExps.length === 0) return null;

  return (
    <div className="space-y-3.5">
      {validExps.map((exp, idx) => {
        const lines = splitDescriptionLines(exp.description);
        return (
          <div
            key={idx}
            className={withTimeline ? 'relative pl-4 border-l-2' : ''}
            style={withTimeline ? { borderColor: `${accent}35` } : undefined}
          >
            {withTimeline && (
              <span
                className="w-2.5 h-2.5 rounded-full absolute -left-[6px] top-1 ring-2 ring-white"
                style={{ backgroundColor: accent }}
              />
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold text-[13px] leading-snug" style={{ color: primary }}>
                {exp.role || 'Poste'}
              </p>
              {exp.period && (
                <span className="text-[10.5px] font-medium text-slate-500 tabular-nums shrink-0">
                  {exp.period}
                </span>
              )}
            </div>
            {(exp.company || exp.location) && (
              <p className="text-[11px] font-medium mt-0.5" style={{ color: accent }}>
                {[exp.company, exp.location].filter(Boolean).join(' · ')}
              </p>
            )}
            {lines.length > 0 && (
              <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-600 list-disc pl-4">
                {lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EducationList({
  form,
  accent,
  primary,
}: {
  form: CvFormData;
  accent: string;
  primary: string;
}) {
  const validEdu = form.education.filter((e) => e.degree || e.institution);
  if (validEdu.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {validEdu.map((ed, idx) => (
        <div key={idx}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold text-[12.5px] leading-snug" style={{ color: primary }}>
              {ed.degree || 'Diplôme'}
            </p>
            {ed.period && (
              <span className="text-[10.5px] text-slate-500 tabular-nums shrink-0">{ed.period}</span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {ed.institution}
            {ed.details ? <span style={{ color: accent }}> · {ed.details}</span> : null}
          </p>
        </div>
      ))}
    </div>
  );
}

function SectionHeading({
  title,
  primary,
  accent,
  variant = 'underline',
  icon,
}: {
  title: string;
  primary: string;
  accent: string;
  variant?: 'underline' | 'bar' | 'serif' | 'caps';
  icon?: 'work' | 'edu';
}) {
  if (variant === 'bar') {
    return (
      <div className="flex items-center gap-2 mb-2.5">
        <span className="w-1 h-4 rounded-full" style={{ backgroundColor: accent }} />
        <h4 className="font-display text-[11px] font-bold uppercase tracking-wider" style={{ color: primary }}>
          {title}
        </h4>
      </div>
    );
  }
  if (variant === 'serif') {
    return (
      <h4
        className="font-serif text-[13px] font-bold tracking-wide pb-1 mb-2.5 border-b"
        style={{ color: primary, borderColor: `${primary}30` }}
      >
        {title}
      </h4>
    );
  }
  if (variant === 'caps') {
    return (
      <h4
        className="text-[10.5px] font-bold uppercase tracking-[0.14em] pb-1 mb-2.5 border-b"
        style={{ color: primary, borderColor: '#CBD5E1' }}
      >
        {title}
      </h4>
    );
  }
  return (
    <div className="flex items-center gap-1.5 pb-1 mb-2.5 border-b-2" style={{ borderColor: `${accent}30` }}>
      {icon === 'work' && <Briefcase className="w-3.5 h-3.5" style={{ color: accent }} />}
      {icon === 'edu' && <GraduationCap className="w-3.5 h-3.5" style={{ color: accent }} />}
      <h4 className="font-display text-[11px] font-bold uppercase tracking-wider" style={{ color: primary }}>
        {title}
      </h4>
    </div>
  );
}

/**
 * Miniature layout thumbnail used inside the Canva-like CV template picker
 */
export function CvDesignThumbnail({
  design,
  palette,
  active,
}: {
  design: CvDesignId;
  palette: CvColorPalette;
  active: boolean;
}) {
  return (
    <div
      className={`w-full aspect-[210/297] rounded-md overflow-hidden bg-white border transition-all ${
        active ? 'ring-2 ring-offset-1 shadow-sm' : 'border-slate-200'
      }`}
      style={active ? { borderColor: palette.accent, boxShadow: `0 0 0 2px ${palette.accent}35` } : undefined}
    >
      {design === 'horizon' && (
        <div className="w-full h-full flex">
          <div className="w-[36%] h-full p-1.5 flex flex-col items-center gap-1.5" style={{ backgroundColor: palette.primary }}>
            <div className="w-5 h-5 rounded-full bg-white/85 mt-1" />
            <div className="w-full h-0.5 rounded bg-white/30" />
            <div className="w-full space-y-1">
              <div className="h-1 w-4/5 rounded bg-white/50" />
              <div className="h-1 w-3/5 rounded bg-white/30" />
              <div className="h-1 w-full rounded bg-white/30" />
            </div>
            <div className="w-full space-y-1 mt-auto mb-1">
              <div className="h-1 w-full rounded" style={{ backgroundColor: palette.accent }} />
              <div className="h-1 w-2/3 rounded bg-white/40" />
            </div>
          </div>
          <div className="flex-1 p-1.5 space-y-1.5">
            <div className="h-2 w-4/5 rounded" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-1/2 rounded" style={{ backgroundColor: palette.accent }} />
            <div className="h-0.5 w-full bg-slate-200 mt-1" />
            <div className="space-y-1">
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
              <div className="h-1 w-2/3 rounded bg-slate-100" />
            </div>
            <div className="h-1.5 w-1/2 rounded mt-1" style={{ backgroundColor: `${palette.accent}70` }} />
            <div className="space-y-1">
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-4/5 rounded bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {design === 'prestige' && (
        <div className="w-full h-full flex flex-col">
          <div className="h-[28%] px-2 py-1.5 flex items-center justify-between" style={{ backgroundColor: palette.primary }}>
            <div className="space-y-1 flex-1">
              <div className="h-2 w-3/4 rounded bg-white" />
              <div className="h-1 w-1/2 rounded" style={{ backgroundColor: palette.mutedText }} />
            </div>
            <div className="w-5 h-5 rounded-full bg-white/85 shrink-0" />
          </div>
          <div className="h-0.5 w-full" style={{ backgroundColor: palette.accent }} />
          <div className="flex-1 p-1.5 flex gap-1.5">
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-2/3 rounded" style={{ backgroundColor: palette.primary }} />
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
              <div className="h-1 w-full rounded bg-slate-100" />
            </div>
            <div className="w-[34%] space-y-1">
              <div className="h-1.5 w-4/5 rounded" style={{ backgroundColor: palette.accent }} />
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-4/5 rounded bg-slate-200" />
            </div>
          </div>
        </div>
      )}

      {design === 'studio' && (
        <div className="w-full h-full flex">
          <div className="w-[34%] h-full p-1.5 space-y-1.5" style={{ backgroundColor: palette.softBg }}>
            <div className="w-5 h-5 rounded-md mx-auto mt-1" style={{ backgroundColor: palette.accent }} />
            <div className="space-y-1 mt-1">
              <div className="h-1 w-full rounded" style={{ backgroundColor: `${palette.accent}70` }} />
              <div className="h-1 w-3/4 rounded bg-slate-300" />
              <div className="h-1 w-full rounded" style={{ backgroundColor: `${palette.accent}45` }} />
            </div>
            <div className="space-y-1 pt-1">
              <div className="h-1 w-full rounded bg-white border border-slate-200" />
              <div className="h-1 w-4/5 rounded bg-white border border-slate-200" />
            </div>
          </div>
          <div className="flex-1 p-1.5 space-y-1.5">
            <div className="h-2.5 w-4/5 rounded" style={{ backgroundColor: palette.primary }} />
            <div className="h-1 w-3/5 rounded" style={{ backgroundColor: palette.accent }} />
            <div className="space-y-1 pt-1">
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
              <div className="h-1 w-full rounded bg-slate-100" />
              <div className="h-1 w-4/5 rounded bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {design === 'editorial' && (
        <div className="w-full h-full p-2 flex flex-col gap-1.5">
          <div className="space-y-1 pb-1 border-b" style={{ borderColor: palette.primary }}>
            <div className="h-2.5 w-3/4 rounded bg-slate-900" />
            <div className="h-1 w-2/5 rounded" style={{ backgroundColor: palette.accent }} />
          </div>
          <div className="flex-1 flex gap-1.5">
            <div className="w-[32%] space-y-1 border-r border-slate-200 pr-1">
              <div className="h-1 w-4/5 rounded bg-slate-400" />
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-2/3 rounded bg-slate-200" />
            </div>
            <div className="flex-1 space-y-1">
              <div className="h-1 w-1/2 rounded bg-slate-800" />
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
              <div className="h-1 w-full rounded bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {design === 'atlas' && (
        <div className="w-full h-full flex flex-col p-1.5 gap-1.5">
          <div className="flex gap-1.5 h-[26%]">
            <div className="w-[52%] rounded-sm p-1 flex flex-col justify-center gap-0.5" style={{ backgroundColor: palette.primary }}>
              <div className="h-1.5 w-4/5 rounded bg-white" />
              <div className="h-1 w-3/5 rounded" style={{ backgroundColor: palette.mutedText }} />
            </div>
            <div className="flex-1 rounded-sm p-1 flex flex-col justify-center gap-0.5" style={{ backgroundColor: palette.softBg }}>
              <div className="h-1 w-full rounded bg-slate-300" />
              <div className="h-1 w-3/4 rounded bg-slate-300" />
            </div>
          </div>
          <div className="flex-1 flex gap-1.5">
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-2/3 rounded" style={{ backgroundColor: palette.accent }} />
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
            </div>
            <div className="w-[34%] rounded-sm p-1 space-y-1" style={{ backgroundColor: palette.softBg }}>
              <div className="h-1 w-full rounded" style={{ backgroundColor: `${palette.primary}60` }} />
              <div className="h-1 w-4/5 rounded bg-white" />
              <div className="h-1 w-3/5 rounded bg-white" />
            </div>
          </div>
        </div>
      )}

      {design === 'classique' && (
        <div className="w-full h-full p-2 flex flex-col gap-1.5">
          <div className="flex flex-col items-center gap-1 pb-1.5 border-b border-slate-300">
            <div className="h-2 w-2/3 rounded bg-slate-900" />
            <div className="h-1 w-1/2 rounded" style={{ backgroundColor: palette.accent }} />
          </div>
          <div className="space-y-1">
            <div className="h-1 w-1/3 rounded bg-slate-700" />
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-5/6 rounded bg-slate-200" />
          </div>
          <div className="space-y-1 pt-1">
            <div className="h-1 w-1/3 rounded bg-slate-700" />
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-4/5 rounded bg-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Full live Canva-grade CV preview sheet rendered in A4 aesthetic
 */
export function CvTemplatePreview({ form, design, palette, photoDataUrl }: CvTemplatePreviewProps) {
  const skillsList = splitCommaItems(form.skills);
  const languagesList = splitCommaItems(form.languages);
  const displayName = form.fullName || 'Votre nom complet';
  const headline = form.headline || 'Votre titre professionnel';

  // --- 1. HORIZON (Canva dark colored sidebar + crisp timeline right) ---
  if (design === 'horizon') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-md flex flex-col sm:flex-row min-h-[560px]">
        <aside
          className="sm:w-[35%] p-6 text-white flex flex-col gap-5 shrink-0"
          style={{ backgroundColor: palette.primary }}
        >
          <div className="flex flex-col items-center text-center gap-3">
            <Avatar
              photoDataUrl={photoDataUrl}
              fullName={displayName}
              sizeClass="w-24 h-24 text-2xl"
              bgColor={palette.accent}
              ringClass="ring-4 ring-white/20"
            />
            <div className="sm:hidden">
              <h3 className="font-display text-xl font-bold">{displayName}</h3>
              <p className="text-xs mt-0.5" style={{ color: palette.mutedText }}>
                {headline}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-[11px] text-white/90">
            <h4
              className="text-[10px] font-bold uppercase tracking-[0.14em] pb-1 border-b border-white/20"
              style={{ color: palette.mutedText }}
            >
              Contact
            </h4>
            {form.phone && (
              <p className="flex items-center gap-2 break-all">
                <Phone className="w-3 h-3 shrink-0" style={{ color: palette.mutedText }} />
                {form.phone}
              </p>
            )}
            {form.email && (
              <p className="flex items-center gap-2 break-all">
                <Mail className="w-3 h-3 shrink-0" style={{ color: palette.mutedText }} />
                {form.email}
              </p>
            )}
            {form.location && (
              <p className="flex items-center gap-2">
                <MapPin className="w-3 h-3 shrink-0" style={{ color: palette.mutedText }} />
                {form.location}
              </p>
            )}
            {!form.phone && !form.email && !form.location && (
              <p className="text-white/60 italic">Ville · Téléphone · E-mail</p>
            )}
          </div>

          {skillsList.length > 0 && (
            <div className="space-y-2">
              <h4
                className="text-[10px] font-bold uppercase tracking-[0.14em] pb-1 border-b border-white/20"
                style={{ color: palette.mutedText }}
              >
                Compétences
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {skillsList.map((skill, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 text-[10.5px] rounded bg-white/12 text-white leading-snug"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {languagesList.length > 0 && (
            <div className="space-y-2">
              <h4
                className="text-[10px] font-bold uppercase tracking-[0.14em] pb-1 border-b border-white/20"
                style={{ color: palette.mutedText }}
              >
                Langues
              </h4>
              <div className="space-y-1.5 text-[11px]">
                {languagesList.map((lang, i) => (
                  <div key={i} className="space-y-1">
                    <p className="text-white/95">{lang}</p>
                    <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: i === 0 ? '95%' : i === 1 ? '80%' : '65%', backgroundColor: palette.accent }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {form.certifications && (
            <div className="space-y-1.5">
              <h4
                className="text-[10px] font-bold uppercase tracking-[0.14em] pb-1 border-b border-white/20"
                style={{ color: palette.mutedText }}
              >
                Certifications
              </h4>
              <p className="text-[11px] leading-relaxed text-white/85 whitespace-pre-line">
                {form.certifications}
              </p>
            </div>
          )}
        </aside>

        <main className="flex-1 p-7 space-y-5">
          <header className="hidden sm:block pb-4 border-b border-slate-200">
            <h3 className="font-display text-2xl font-extrabold tracking-tight" style={{ color: palette.primary }}>
              {displayName}
            </h3>
            <p className="text-sm font-semibold mt-0.5" style={{ color: palette.accent }}>
              {headline}
            </p>
          </header>

          {form.summary && (
            <section>
              <SectionHeading title="Profil professionnel" primary={palette.primary} accent={palette.accent} />
              <p className="text-[11.5px] leading-relaxed text-slate-600">{form.summary}</p>
            </section>
          )}

          {form.experiences.some((e) => e.role || e.company || e.description) && (
            <section>
              <SectionHeading
                title="Expériences professionnelles"
                primary={palette.primary}
                accent={palette.accent}
                icon="work"
              />
              <ExperienceList form={form} accent={palette.accent} primary={palette.primary} withTimeline />
            </section>
          )}

          {form.education.some((e) => e.degree || e.institution) && (
            <section>
              <SectionHeading title="Formations" primary={palette.primary} accent={palette.accent} icon="edu" />
              <EducationList form={form} accent={palette.accent} primary={palette.primary} />
            </section>
          )}

          {form.projects && (
            <section>
              <SectionHeading title="Projets & réalisations" primary={palette.primary} accent={palette.accent} />
              <p className="text-[11.5px] leading-relaxed text-slate-600 whitespace-pre-line">{form.projects}</p>
            </section>
          )}
        </main>
      </div>
    );
  }

  // --- 2. PRESTIGE (Bold executive full-width banner + 2-column grid) ---
  if (design === 'prestige') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-md min-h-[560px]">
        <header
          className="px-8 py-7 text-white flex items-center justify-between gap-5"
          style={{ backgroundColor: palette.primary }}
        >
          <div className="min-w-0">
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight truncate">
              {displayName}
            </h3>
            <p className="text-sm font-medium mt-1" style={{ color: palette.mutedText }}>
              {headline}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/80 mt-3">
              {form.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {form.location}
                </span>
              )}
              {form.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {form.phone}
                </span>
              )}
              {form.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3" /> {form.email}
                </span>
              )}
            </div>
          </div>
          <Avatar
            photoDataUrl={photoDataUrl}
            fullName={displayName}
            sizeClass="w-20 h-20 text-xl"
            bgColor={palette.accent}
            ringClass="ring-4 ring-white/25"
          />
        </header>
        <div className="h-1.5 w-full" style={{ backgroundColor: palette.accent }} />

        <div className="p-7 space-y-5">
          {form.summary && (
            <section className="p-4 rounded-lg border-l-4" style={{ backgroundColor: palette.softBg, borderColor: palette.accent }}>
              <p className="text-[11.5px] leading-relaxed text-slate-700">{form.summary}</p>
            </section>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
            <div className="sm:col-span-8 space-y-5">
              {form.experiences.some((e) => e.role || e.company || e.description) && (
                <section>
                  <SectionHeading title="Parcours professionnel" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <ExperienceList form={form} accent={palette.accent} primary={palette.primary} />
                </section>
              )}
              {form.projects && (
                <section>
                  <SectionHeading title="Projets & réalisations" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <p className="text-[11.5px] leading-relaxed text-slate-600 whitespace-pre-line">{form.projects}</p>
                </section>
              )}
            </div>

            <div className="sm:col-span-4 space-y-5">
              {form.education.some((e) => e.degree || e.institution) && (
                <section>
                  <SectionHeading title="Formations" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <EducationList form={form} accent={palette.accent} primary={palette.primary} />
                </section>
              )}
              {skillsList.length > 0 && (
                <section>
                  <SectionHeading title="Compétences" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <div className="flex flex-wrap gap-1.5">
                    {skillsList.map((s, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 text-[10.5px] font-medium rounded border"
                        style={{
                          backgroundColor: palette.softBg,
                          borderColor: `${palette.accent}35`,
                          color: palette.primary,
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </section>
              )}
              {languagesList.length > 0 && (
                <section>
                  <SectionHeading title="Langues" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <ul className="space-y-1 text-[11px] text-slate-700">
                    {languagesList.map((l, i) => (
                      <li key={i}>• {l}</li>
                    ))}
                  </ul>
                </section>
              )}
              {form.certifications && (
                <section>
                  <SectionHeading title="Certifications" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <p className="text-[11px] text-slate-600 whitespace-pre-line">{form.certifications}</p>
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- 3. STUDIO (Soft tinted Canva sidebar + rounded portrait + skill bars) ---
  if (design === 'studio') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-md flex flex-col sm:flex-row min-h-[560px]">
        <aside className="sm:w-[34%] p-6 space-y-5 shrink-0" style={{ backgroundColor: palette.softBg }}>
          <div className="flex justify-center">
            <Avatar
              photoDataUrl={photoDataUrl}
              fullName={displayName}
              sizeClass="w-24 h-24 text-2xl"
              bgColor={palette.accent}
              roundedClass="rounded-2xl"
              ringClass="ring-4 ring-white shadow-sm"
            />
          </div>

          <div className="space-y-2 text-[11px] text-slate-700">
            <SectionHeading title="Contact" primary={palette.primary} accent={palette.accent} variant="bar" />
            {form.location && (
              <p className="flex items-center gap-2">
                <MapPin className="w-3 h-3 shrink-0" style={{ color: palette.accent }} />
                {form.location}
              </p>
            )}
            {form.phone && (
              <p className="flex items-center gap-2">
                <Phone className="w-3 h-3 shrink-0" style={{ color: palette.accent }} />
                {form.phone}
              </p>
            )}
            {form.email && (
              <p className="flex items-center gap-2 break-all">
                <Mail className="w-3 h-3 shrink-0" style={{ color: palette.accent }} />
                {form.email}
              </p>
            )}
          </div>

          {skillsList.length > 0 && (
            <div className="space-y-2">
              <SectionHeading title="Compétences" primary={palette.primary} accent={palette.accent} variant="bar" />
              <div className="space-y-2">
                {skillsList.slice(0, 8).map((s, i) => (
                  <div key={i} className="space-y-1">
                    <p className="text-[11px] font-medium text-slate-800">{s}</p>
                    <div className="h-1.5 bg-white rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(60, 96 - i * 5)}%`,
                          backgroundColor: palette.accent,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {languagesList.length > 0 && (
            <div className="space-y-1.5">
              <SectionHeading title="Langues" primary={palette.primary} accent={palette.accent} variant="bar" />
              <div className="flex flex-wrap gap-1.5">
                {languagesList.map((l, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 text-[10.5px] font-medium bg-white rounded border border-slate-200 text-slate-700"
                  >
                    {l}
                  </span>
                ))}
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 p-7 space-y-5">
          <header>
            <h3 className="font-display text-2xl font-extrabold tracking-tight" style={{ color: palette.primary }}>
              {displayName}
            </h3>
            <p className="text-sm font-semibold mt-0.5" style={{ color: palette.accent }}>
              {headline}
            </p>
            <div className="h-1 w-14 rounded-full mt-3" style={{ backgroundColor: palette.accent }} />
          </header>

          {form.summary && (
            <p className="text-[11.5px] leading-relaxed text-slate-600">{form.summary}</p>
          )}

          {form.experiences.some((e) => e.role || e.company || e.description) && (
            <section>
              <SectionHeading title="Expériences" primary={palette.primary} accent={palette.accent} variant="bar" />
              <ExperienceList form={form} accent={palette.accent} primary={palette.primary} withTimeline />
            </section>
          )}

          {form.education.some((e) => e.degree || e.institution) && (
            <section>
              <SectionHeading title="Formations" primary={palette.primary} accent={palette.accent} variant="bar" />
              <EducationList form={form} accent={palette.accent} primary={palette.primary} />
            </section>
          )}

          {(form.certifications || form.projects) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {form.certifications && (
                <section>
                  <SectionHeading title="Certifications" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <p className="text-[11px] text-slate-600 whitespace-pre-line">{form.certifications}</p>
                </section>
              )}
              {form.projects && (
                <section>
                  <SectionHeading title="Projets" primary={palette.primary} accent={palette.accent} variant="bar" />
                  <p className="text-[11px] text-slate-600 whitespace-pre-line">{form.projects}</p>
                </section>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // --- 4. EDITORIAL (Minimalist magazine serif headings + balanced 2-col split) ---
  if (design === 'editorial') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-md p-8 space-y-6 min-h-[560px]">
        <header className="flex items-center justify-between gap-4 pb-5 border-b-2" style={{ borderColor: palette.primary }}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: palette.accent }}>
              {headline}
            </p>
            <h3 className="font-serif text-3xl font-bold mt-1" style={{ color: palette.primary }}>
              {displayName}
            </h3>
            <p className="text-[11px] text-slate-500 mt-2">
              {[form.location, form.phone, form.email].filter(Boolean).join('  ·  ') || 'Ville · Téléphone · E-mail'}
            </p>
          </div>
          {photoDataUrl && (
            <Avatar
              photoDataUrl={photoDataUrl}
              fullName={displayName}
              sizeClass="w-20 h-20"
              bgColor={palette.primary}
              roundedClass="rounded-lg"
            />
          )}
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
          <div className="sm:col-span-4 space-y-5 sm:border-r sm:border-slate-200 sm:pr-5">
            {form.summary && (
              <section>
                <SectionHeading title="À propos" primary={palette.primary} accent={palette.accent} variant="serif" />
                <p className="text-[11.5px] leading-relaxed text-slate-600">{form.summary}</p>
              </section>
            )}
            {skillsList.length > 0 && (
              <section>
                <SectionHeading title="Expertises" primary={palette.primary} accent={palette.accent} variant="serif" />
                <ul className="space-y-1 text-[11px] text-slate-700">
                  {skillsList.map((s, i) => (
                    <li key={i}>— {s}</li>
                  ))}
                </ul>
              </section>
            )}
            {languagesList.length > 0 && (
              <section>
                <SectionHeading title="Langues" primary={palette.primary} accent={palette.accent} variant="serif" />
                <p className="text-[11px] leading-relaxed text-slate-700">{languagesList.join(' · ')}</p>
              </section>
            )}
            {form.certifications && (
              <section>
                <SectionHeading title="Certifications" primary={palette.primary} accent={palette.accent} variant="serif" />
                <p className="text-[11px] leading-relaxed text-slate-600 whitespace-pre-line">{form.certifications}</p>
              </section>
            )}
          </div>

          <div className="sm:col-span-8 space-y-5">
            {form.experiences.some((e) => e.role || e.company || e.description) && (
              <section>
                <SectionHeading title="Expériences professionnelles" primary={palette.primary} accent={palette.accent} variant="serif" />
                <ExperienceList form={form} accent={palette.accent} primary={palette.primary} />
              </section>
            )}
            {form.education.some((e) => e.degree || e.institution) && (
              <section>
                <SectionHeading title="Formation académique" primary={palette.primary} accent={palette.accent} variant="serif" />
                <EducationList form={form} accent={palette.accent} primary={palette.primary} />
              </section>
            )}
            {form.projects && (
              <section>
                <SectionHeading title="Projets & réalisations" primary={palette.primary} accent={palette.accent} variant="serif" />
                <p className="text-[11.5px] leading-relaxed text-slate-600 whitespace-pre-line">{form.projects}</p>
              </section>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- 5. ATLAS (Structured corporate bento blocks) ---
  if (design === 'atlas') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-md p-6 space-y-5 min-h-[560px]">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div
            className="sm:col-span-7 rounded-xl p-5 text-white flex items-center gap-4"
            style={{ backgroundColor: palette.primary }}
          >
            <Avatar
              photoDataUrl={photoDataUrl}
              fullName={displayName}
              sizeClass="w-16 h-16 text-lg"
              bgColor={palette.accent}
              ringClass="ring-2 ring-white/30"
            />
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold truncate">{displayName}</h3>
              <p className="text-xs font-medium mt-0.5 truncate" style={{ color: palette.mutedText }}>
                {headline}
              </p>
            </div>
          </div>

          <div
            className="sm:col-span-5 rounded-xl p-4 flex flex-col justify-center gap-1.5 text-[11px] text-slate-700"
            style={{ backgroundColor: palette.softBg }}
          >
            {form.location && (
              <p className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accent }} />
                {form.location}
              </p>
            )}
            {form.phone && (
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accent }} />
                {form.phone}
              </p>
            )}
            {form.email && (
              <p className="flex items-center gap-2 break-all">
                <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accent }} />
                {form.email}
              </p>
            )}
            {!form.location && !form.phone && !form.email && (
              <p className="text-slate-500 italic">Vos coordonnées s’afficheront ici</p>
            )}
          </div>
        </div>

        {form.summary && (
          <p className="text-[11.5px] leading-relaxed text-slate-600 px-1">{form.summary}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
          <div className="sm:col-span-8 space-y-5">
            {form.experiences.some((e) => e.role || e.company || e.description) && (
              <section>
                <SectionHeading title="Expériences professionnelles" primary={palette.primary} accent={palette.accent} icon="work" />
                <ExperienceList form={form} accent={palette.accent} primary={palette.primary} withTimeline />
              </section>
            )}
            {form.education.some((e) => e.degree || e.institution) && (
              <section>
                <SectionHeading title="Formations" primary={palette.primary} accent={palette.accent} icon="edu" />
                <EducationList form={form} accent={palette.accent} primary={palette.primary} />
              </section>
            )}
          </div>

          <div className="sm:col-span-4 space-y-4">
            {skillsList.length > 0 && (
              <section className="rounded-xl p-4" style={{ backgroundColor: palette.softBg }}>
                <SectionHeading title="Compétences" primary={palette.primary} accent={palette.accent} variant="bar" />
                <div className="flex flex-wrap gap-1.5">
                  {skillsList.map((s, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-[10.5px] font-medium bg-white rounded border border-slate-200 text-slate-800"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </section>
            )}
            {languagesList.length > 0 && (
              <section className="rounded-xl p-4 border border-slate-200">
                <SectionHeading title="Langues" primary={palette.primary} accent={palette.accent} variant="bar" />
                <ul className="space-y-1 text-[11px] text-slate-700">
                  {languagesList.map((l, i) => (
                    <li key={i}>• {l}</li>
                  ))}
                </ul>
              </section>
            )}
            {form.certifications && (
              <section className="rounded-xl p-4 border border-slate-200">
                <SectionHeading title="Certifications" primary={palette.primary} accent={palette.accent} variant="bar" />
                <p className="text-[11px] text-slate-600 whitespace-pre-line">{form.certifications}</p>
              </section>
            )}
            {form.projects && (
              <section className="rounded-xl p-4 border border-slate-200">
                <SectionHeading title="Projets" primary={palette.primary} accent={palette.accent} variant="bar" />
                <p className="text-[11px] text-slate-600 whitespace-pre-line">{form.projects}</p>
              </section>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- 6. CLASSIQUE ATS (Refined single-column layout optimal for ATS) ---
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-md p-8 space-y-5 min-h-[560px]">
      <header className="text-center pb-4 border-b border-slate-300">
        <h3 className="font-display text-2xl font-bold tracking-tight" style={{ color: palette.primary }}>
          {displayName}
        </h3>
        <p className="text-sm font-medium mt-1" style={{ color: palette.accent }}>
          {headline}
        </p>
        <p className="text-xs text-slate-500 mt-2">
          {[form.location, form.phone, form.email].filter(Boolean).join(' · ') || 'Ville · Téléphone · E-mail'}
        </p>
      </header>

      {form.summary && (
        <section>
          <SectionHeading title="Profil professionnel" primary={palette.primary} accent={palette.accent} variant="caps" />
          <p className="text-[12px] leading-relaxed text-slate-700">{form.summary}</p>
        </section>
      )}

      {form.experiences.some((e) => e.role || e.company || e.description) && (
        <section>
          <SectionHeading title="Expériences professionnelles" primary={palette.primary} accent={palette.accent} variant="caps" />
          <ExperienceList form={form} accent={palette.accent} primary={palette.primary} />
        </section>
      )}

      {form.education.some((e) => e.degree || e.institution) && (
        <section>
          <SectionHeading title="Formations" primary={palette.primary} accent={palette.accent} variant="caps" />
          <EducationList form={form} accent={palette.accent} primary={palette.primary} />
        </section>
      )}

      {(form.skills || form.languages) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {form.skills && (
            <section>
              <SectionHeading title="Compétences" primary={palette.primary} accent={palette.accent} variant="caps" />
              <p className="text-[11.5px] leading-relaxed text-slate-700">{form.skills}</p>
            </section>
          )}
          {form.languages && (
            <section>
              <SectionHeading title="Langues" primary={palette.primary} accent={palette.accent} variant="caps" />
              <p className="text-[11.5px] leading-relaxed text-slate-700">{form.languages}</p>
            </section>
          )}
        </div>
      )}

      {form.certifications && (
        <section>
          <SectionHeading title="Certifications" primary={palette.primary} accent={palette.accent} variant="caps" />
          <p className="text-[11.5px] leading-relaxed text-slate-700 whitespace-pre-line">{form.certifications}</p>
        </section>
      )}

      {form.projects && (
        <section>
          <SectionHeading title="Projets et réalisations" primary={palette.primary} accent={palette.accent} variant="caps" />
          <p className="text-[11.5px] leading-relaxed text-slate-700 whitespace-pre-line">{form.projects}</p>
        </section>
      )}
    </div>
  );
}
