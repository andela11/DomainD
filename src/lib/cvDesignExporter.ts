import { jsPDF } from 'jspdf';
import type { CvFormData } from '../types/documind.ts';
import {
  getInitials,
  splitCommaItems,
  splitDescriptionLines,
  type CvColorPalette,
  type CvDesignId,
} from './cvThemes.ts';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function slugifyCvName(name: string): string {
  return (
    `cv-${name || 'documind'}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'cv-documind'
  );
}

function drawRoundedPhotoOrInitials(
  pdf: jsPDF,
  x: number,
  y: number,
  size: number,
  fullName: string,
  accentHex: string,
  photoDataUrl?: string,
  rounded = false,
) {
  const [ar, ag, ab] = hexToRgb(accentHex);
  if (photoDataUrl && (photoDataUrl.startsWith('data:image/jpeg') || photoDataUrl.startsWith('data:image/png'))) {
    const fmt = photoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    try {
      pdf.addImage(photoDataUrl, fmt, x, y, size, size, undefined, 'FAST');
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineWidth(1.5);
      pdf.roundedRect(x, y, size, size, rounded ? 6 : size / 2, rounded ? 6 : size / 2, 'S');
      return;
    } catch {
      // Fallback to initials below
    }
  }
  pdf.setFillColor(ar, ag, ab);
  pdf.roundedRect(x, y, size, size, rounded ? 8 : size / 2, rounded ? 8 : size / 2, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(size * 0.34);
  pdf.setTextColor(255, 255, 255);
  pdf.text(getInitials(fullName), x + size / 2, y + size * 0.61, { align: 'center' });
}

function drawWrappedText(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxY: number,
  onNewPage?: () => number,
): number {
  const lines = pdf.splitTextToSize(text.trim(), maxWidth) as string[];
  let curY = y;
  for (const line of lines) {
    if (curY + lineHeight > maxY && onNewPage) {
      curY = onNewPage();
    }
    pdf.text(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawExperiences(
  pdf: jsPDF,
  form: CvFormData,
  x: number,
  startY: number,
  width: number,
  maxY: number,
  primary: [number, number, number],
  accent: [number, number, number],
  withTimeline: boolean,
  onNewPage: () => number,
): number {
  let y = startY;
  const exps = form.experiences.filter((e) => e.role || e.company || e.description);
  const contentX = withTimeline ? x + 10 : x;
  const contentW = withTimeline ? width - 10 : width;

  for (const exp of exps) {
    if (y + 38 > maxY) y = onNewPage();
    const blockStart = y;

    if (withTimeline) {
      pdf.setFillColor(accent[0], accent[1], accent[2]);
      pdf.circle(x + 2.5, y - 3, 2.3, 'F');
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    const roleLabel = exp.role || 'Poste';
    pdf.text(roleLabel, contentX, y);

    if (exp.period) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.2);
      pdf.setTextColor(100, 116, 139);
      pdf.text(exp.period, x + width, y, { align: 'right' });
    }
    y += 12;

    const meta = [exp.company, exp.location].filter(Boolean).join(' · ');
    if (meta) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(accent[0], accent[1], accent[2]);
      pdf.text(meta, contentX, y);
      y += 11;
    }

    const lines = splitDescriptionLines(exp.description);
    if (lines.length > 0) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.6);
      pdf.setTextColor(51, 65, 85);
      for (const l of lines) {
        y = drawWrappedText(pdf, `• ${l}`, contentX + 2, y, contentW - 2, 11.5, maxY, onNewPage);
      }
    }

    if (withTimeline && y > blockStart + 10) {
      pdf.setDrawColor(accent[0], accent[1], accent[2]);
      pdf.setLineWidth(0.7);
      pdf.line(x + 2.5, blockStart + 2, x + 2.5, y - 6);
    }
    y += 8;
  }
  return y;
}

function drawEducation(
  pdf: jsPDF,
  form: CvFormData,
  x: number,
  startY: number,
  width: number,
  maxY: number,
  primary: [number, number, number],
  accent: [number, number, number],
  onNewPage: () => number,
): number {
  let y = startY;
  const edus = form.education.filter((e) => e.degree || e.institution);
  for (const ed of edus) {
    if (y + 28 > maxY) y = onNewPage();
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    const degreeLines = pdf.splitTextToSize(ed.degree || 'Diplôme', width - 58) as string[];
    pdf.text(degreeLines, x, y);
    if (ed.period) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(ed.period, x + width, y, { align: 'right' });
    }
    y += degreeLines.length * 11;

    const instLine = [ed.institution, ed.details].filter(Boolean).join(' · ');
    if (instLine) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.4);
      pdf.setTextColor(accent[0], accent[1], accent[2]);
      y = drawWrappedText(pdf, instLine, x, y, width, 11, maxY, onNewPage);
    }
    y += 6;
  }
  return y;
}

function drawMainSectionTitle(
  pdf: jsPDF,
  title: string,
  x: number,
  y: number,
  width: number,
  primary: [number, number, number],
  accent: [number, number, number],
  style: 'underline' | 'bar' | 'serif' | 'caps' = 'underline',
): number {
  if (style === 'bar') {
    pdf.setFillColor(accent[0], accent[1], accent[2]);
    pdf.rect(x, y - 8, 3, 10, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    pdf.text(title.toUpperCase(), x + 8, y);
    return y + 14;
  }
  if (style === 'serif') {
    pdf.setFont('times', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    pdf.text(title, x, y);
    pdf.setDrawColor(primary[0], primary[1], primary[2]);
    pdf.setLineWidth(0.5);
    pdf.line(x, y + 3.5, x + width, y + 3.5);
    return y + 15;
  }
  if (style === 'caps') {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    pdf.text(title.toUpperCase(), x, y);
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.7);
    pdf.line(x, y + 3.5, x + width, y + 3.5);
    return y + 15;
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(primary[0], primary[1], primary[2]);
  pdf.text(title.toUpperCase(), x, y);
  pdf.setDrawColor(accent[0], accent[1], accent[2]);
  pdf.setLineWidth(1.2);
  pdf.line(x, y + 3.5, x + Math.min(48, width), y + 3.5);
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.5);
  pdf.line(x + Math.min(48, width), y + 3.5, x + width, y + 3.5);
  return y + 15;
}

/**
 * Generates a crisp, vector A4 PDF matching the selected Canva-grade CV design.
 */
export function exportDesignedCvPdf(params: {
  form: CvFormData;
  design: CvDesignId;
  palette: CvColorPalette;
  photoDataUrl?: string;
}): void {
  const { form, design, palette, photoDataUrl } = params;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();   // 595.28
  const pageH = pdf.internal.pageSize.getHeight();  // 841.89
  const maxY = pageH - 36;

  const primary = hexToRgb(palette.primary);
  const accent = hexToRgb(palette.accent);
  const soft = hexToRgb(palette.softBg);
  const muted = hexToRgb(palette.mutedText);

  const displayName = form.fullName || 'Votre Nom Complet';
  const headline = form.headline || 'Votre Titre Professionnel';
  const skills = splitCommaItems(form.skills);
  const languages = splitCommaItems(form.languages);

  const addSidebarHeaderBlock = (
    sx: number,
    sy: number,
    sw: number,
    title: string,
    lightText: boolean,
  ): number => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    if (lightText) {
      pdf.setTextColor(muted[0], muted[1], muted[2]);
    } else {
      pdf.setTextColor(primary[0], primary[1], primary[2]);
    }
    pdf.text(title.toUpperCase(), sx, sy);
    if (lightText) {
      pdf.setDrawColor(255, 255, 255);
    } else {
      pdf.setDrawColor(accent[0], accent[1], accent[2]);
    }
    pdf.setLineWidth(0.6);
    pdf.line(sx, sy + 3, sx + sw, sy + 3);
    return sy + 14;
  };

  // --- LAYOUT 1 & 3: HORIZON (dark sidebar) / STUDIO (soft tinted sidebar) ---
  if (design === 'horizon' || design === 'studio') {
    const isDark = design === 'horizon';
    const sideW = 198;
    const drawSideBg = () => {
      const bg = isDark ? primary : soft;
      pdf.setFillColor(bg[0], bg[1], bg[2]);
      pdf.rect(0, 0, sideW, pageH, 'F');
    };
    drawSideBg();

    // Sidebar content
    const sx = 22;
    const sw = sideW - 44;
    drawRoundedPhotoOrInitials(pdf, (sideW - 76) / 2, 34, 76, displayName, palette.accent, photoDataUrl, !isDark);
    let sy = 136;

    sy = addSidebarHeaderBlock(sx, sy, sw, 'Contact', isDark);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.4);
    pdf.setTextColor(isDark ? 241 : 51, isDark ? 245 : 65, isDark ? 249 : 85);
    for (const info of [form.phone, form.email, form.location].filter(Boolean)) {
      sy = drawWrappedText(pdf, info, sx, sy, sw, 11.5, maxY);
      sy += 2;
    }
    sy += 12;

    if (skills.length > 0) {
      sy = addSidebarHeaderBlock(sx, sy, sw, 'Compétences', isDark);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.3);
      for (let i = 0; i < Math.min(skills.length, 14); i++) {
        const s = skills[i];
        pdf.setTextColor(isDark ? 255 : 30, isDark ? 255 : 41, isDark ? 255 : 59);
        sy = drawWrappedText(pdf, s, sx, sy, sw, 11, maxY);
        if (!isDark && i < 8) {
          pdf.setFillColor(255, 255, 255);
          pdf.roundedRect(sx, sy - 4, sw, 4, 2, 2, 'F');
          pdf.setFillColor(accent[0], accent[1], accent[2]);
          pdf.roundedRect(sx, sy - 4, sw * Math.max(0.6, 0.96 - i * 0.05), 4, 2, 2, 'F');
          sy += 6;
        }
      }
      sy += 10;
    }

    if (languages.length > 0) {
      sy = addSidebarHeaderBlock(sx, sy, sw, 'Langues', isDark);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.4);
      languages.slice(0, 6).forEach((l, i) => {
        pdf.setTextColor(isDark ? 255 : 30, isDark ? 255 : 41, isDark ? 255 : 59);
        sy = drawWrappedText(pdf, l, sx, sy, sw, 11, maxY);
        if (isDark) {
          pdf.setFillColor(255, 255, 255);
          pdf.rect(sx, sy - 4, sw, 2.5, 'F');
          pdf.setFillColor(accent[0], accent[1], accent[2]);
          pdf.rect(sx, sy - 4, sw * (i === 0 ? 0.95 : i === 1 ? 0.8 : 0.65), 2.5, 'F');
          sy += 6;
        }
      });
      sy += 10;
    }

    if (form.certifications) {
      sy = addSidebarHeaderBlock(sx, sy, sw, 'Certifications', isDark);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.1);
      pdf.setTextColor(isDark ? 226 : 51, isDark ? 232 : 65, isDark ? 240 : 85);
      drawWrappedText(pdf, form.certifications, sx, sy, sw, 11, maxY);
    }

    // Main column
    const mx = sideW + 28;
    const mw = pageW - mx - 30;
    const onNewPage = () => {
      pdf.addPage();
      drawSideBg();
      return 44;
    };

    let my = 52;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    my = drawWrappedText(pdf, displayName, mx, my, mw, 25, maxY);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(accent[0], accent[1], accent[2]);
    my = drawWrappedText(pdf, headline, mx, my, mw, 14, maxY);

    if (!isDark) {
      pdf.setFillColor(accent[0], accent[1], accent[2]);
      pdf.roundedRect(mx, my + 2, 42, 3, 1.5, 1.5, 'F');
      my += 16;
    } else {
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.7);
      pdf.line(mx, my + 4, mx + mw, my + 4);
      my += 18;
    }

    const headingStyle = isDark ? 'underline' : 'bar';
    if (form.summary) {
      my = drawMainSectionTitle(pdf, 'Profil professionnel', mx, my, mw, primary, accent, headingStyle);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(51, 65, 85);
      my = drawWrappedText(pdf, form.summary, mx, my, mw, 12.5, maxY, onNewPage) + 12;
    }

    if (form.experiences.some((e) => e.role || e.company || e.description)) {
      my = drawMainSectionTitle(pdf, 'Expériences professionnelles', mx, my, mw, primary, accent, headingStyle);
      my = drawExperiences(pdf, form, mx, my, mw, maxY, primary, accent, true, onNewPage) + 8;
    }

    if (form.education.some((e) => e.degree || e.institution)) {
      my = drawMainSectionTitle(pdf, 'Formations', mx, my, mw, primary, accent, headingStyle);
      my = drawEducation(pdf, form, mx, my, mw, maxY, primary, accent, onNewPage) + 8;
    }

    if (form.projects) {
      if (my + 36 > maxY) my = onNewPage();
      my = drawMainSectionTitle(pdf, 'Projets & réalisations', mx, my, mw, primary, accent, headingStyle);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.8);
      pdf.setTextColor(51, 65, 85);
      drawWrappedText(pdf, form.projects, mx, my, mw, 12, maxY, onNewPage);
    }
  } else if (design === 'prestige' || design === 'atlas') {
    // --- LAYOUT 2 & 5: PRESTIGE (full header banner) / ATLAS (bento top blocks) ---
    const m = 34;
    const onNewPage = () => {
      pdf.addPage();
      return 44;
    };
    let y = 0;

    if (design === 'prestige') {
      const headerH = 120;
      pdf.setFillColor(primary[0], primary[1], primary[2]);
      pdf.rect(0, 0, pageW, headerH, 'F');
      pdf.setFillColor(accent[0], accent[1], accent[2]);
      pdf.rect(0, headerH, pageW, 5, 'F');

      drawRoundedPhotoOrInitials(pdf, pageW - m - 68, 26, 68, displayName, palette.accent, photoDataUrl, false);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(22);
      pdf.setTextColor(255, 255, 255);
      pdf.text(displayName, m, 52);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      pdf.setTextColor(muted[0], muted[1], muted[2]);
      pdf.text(headline, m, 72);
      pdf.setFontSize(8.6);
      pdf.setTextColor(226, 232, 240);
      pdf.text([form.location, form.phone, form.email].filter(Boolean).join('   ·   '), m, 94);
      y = headerH + 26;
    } else {
      // Atlas Bento header
      pdf.setFillColor(primary[0], primary[1], primary[2]);
      pdf.roundedRect(m, 30, 310, 82, 8, 8, 'F');
      drawRoundedPhotoOrInitials(pdf, m + 16, 45, 52, displayName, palette.accent, photoDataUrl, false);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(17);
      pdf.setTextColor(255, 255, 255);
      pdf.text(displayName.slice(0, 26), m + 80, 66);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(muted[0], muted[1], muted[2]);
      pdf.text(headline.slice(0, 36), m + 80, 83);

      pdf.setFillColor(soft[0], soft[1], soft[2]);
      pdf.roundedRect(m + 322, 30, pageW - m * 2 - 322, 82, 8, 8, 'F');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      let cy = 54;
      for (const info of [form.location, form.phone, form.email].filter(Boolean)) {
        cy = drawWrappedText(pdf, info, m + 336, cy, pageW - m * 2 - 348, 12, 108);
        cy += 4;
      }
      y = 134;
    }

    if (form.summary) {
      if (design === 'prestige') {
        const sumLines = pdf.splitTextToSize(form.summary, pageW - m * 2 - 24) as string[];
        const boxH = sumLines.length * 12 + 16;
        pdf.setFillColor(soft[0], soft[1], soft[2]);
        pdf.roundedRect(m, y - 6, pageW - m * 2, boxH, 4, 4, 'F');
        pdf.setFillColor(accent[0], accent[1], accent[2]);
        pdf.rect(m, y - 6, 3.5, boxH, 'F');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(51, 65, 85);
        pdf.text(sumLines, m + 12, y + 8);
        y += boxH + 14;
      } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(51, 65, 85);
        y = drawWrappedText(pdf, form.summary, m, y, pageW - m * 2, 12.5, maxY, onNewPage) + 14;
      }
    }

    const colGap = 22;
    const leftW = 328;
    const rightX = m + leftW + colGap;
    const rightW = pageW - rightX - m;

    let ly = y;
    let ry = y;

    if (form.experiences.some((e) => e.role || e.company || e.description)) {
      ly = drawMainSectionTitle(pdf, 'Expériences professionnelles', m, ly, leftW, primary, accent, 'bar');
      ly = drawExperiences(pdf, form, m, ly, leftW, maxY, primary, accent, design === 'atlas', onNewPage) + 10;
    }
    if (design === 'atlas' && form.education.some((e) => e.degree || e.institution)) {
      ly = drawMainSectionTitle(pdf, 'Formations', m, ly, leftW, primary, accent, 'bar');
      ly = drawEducation(pdf, form, m, ly, leftW, maxY, primary, accent, onNewPage) + 10;
    }
    if (design === 'prestige' && form.projects) {
      ly = drawMainSectionTitle(pdf, 'Projets & réalisations', m, ly, leftW, primary, accent, 'bar');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.8);
      pdf.setTextColor(51, 65, 85);
      drawWrappedText(pdf, form.projects, m, ly, leftW, 12, maxY, onNewPage);
    }

    // Right column
    if (design === 'prestige' && form.education.some((e) => e.degree || e.institution)) {
      ry = drawMainSectionTitle(pdf, 'Formations', rightX, ry, rightW, primary, accent, 'bar');
      ry = drawEducation(pdf, form, rightX, ry, rightW, maxY, primary, accent, onNewPage) + 10;
    }
    if (skills.length > 0) {
      ry = drawMainSectionTitle(pdf, 'Compétences', rightX, ry, rightW, primary, accent, 'bar');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      for (const s of skills.slice(0, 14)) {
        ry = drawWrappedText(pdf, `• ${s}`, rightX, ry, rightW, 11.5, maxY);
      }
      ry += 10;
    }
    if (languages.length > 0) {
      ry = drawMainSectionTitle(pdf, 'Langues', rightX, ry, rightW, primary, accent, 'bar');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      for (const l of languages.slice(0, 6)) {
        ry = drawWrappedText(pdf, `• ${l}`, rightX, ry, rightW, 11.5, maxY);
      }
      ry += 10;
    }
    if (form.certifications) {
      ry = drawMainSectionTitle(pdf, 'Certifications', rightX, ry, rightW, primary, accent, 'bar');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.3);
      pdf.setTextColor(71, 85, 105);
      ry = drawWrappedText(pdf, form.certifications, rightX, ry, rightW, 11.5, maxY) + 10;
    }
    if (design === 'atlas' && form.projects) {
      ry = drawMainSectionTitle(pdf, 'Projets', rightX, ry, rightW, primary, accent, 'bar');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.3);
      pdf.setTextColor(71, 85, 105);
      drawWrappedText(pdf, form.projects, rightX, ry, rightW, 11.5, maxY);
    }
  } else if (design === 'editorial') {
    // --- LAYOUT 4: EDITORIAL (serif magazine 2-column) ---
    const m = 42;
    const onNewPage = () => {
      pdf.addPage();
      return 48;
    };
    let y = 52;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(accent[0], accent[1], accent[2]);
    pdf.text(headline.toUpperCase(), m, y);
    y += 22;
    pdf.setFont('times', 'bold');
    pdf.setFontSize(26);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    pdf.text(displayName, m, y);
    y += 16;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    pdf.setTextColor(100, 116, 139);
    pdf.text([form.location, form.phone, form.email].filter(Boolean).join('   ·   '), m, y);

    if (photoDataUrl) {
      drawRoundedPhotoOrInitials(pdf, pageW - m - 62, 34, 62, displayName, palette.primary, photoDataUrl, true);
    }
    y += 14;
    pdf.setDrawColor(primary[0], primary[1], primary[2]);
    pdf.setLineWidth(1.5);
    pdf.line(m, y, pageW - m, y);
    y += 24;

    const leftW = 158;
    const rightX = m + leftW + 24;
    const rightW = pageW - rightX - m;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.7);
    pdf.line(m + leftW + 12, y - 8, m + leftW + 12, pageH - 46);

    let ly = y;
    let ry = y;
    if (form.summary) {
      ly = drawMainSectionTitle(pdf, 'À propos', m, ly, leftW, primary, accent, 'serif');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(71, 85, 105);
      ly = drawWrappedText(pdf, form.summary, m, ly, leftW, 12, maxY) + 12;
    }
    if (skills.length > 0) {
      ly = drawMainSectionTitle(pdf, 'Expertises', m, ly, leftW, primary, accent, 'serif');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      for (const s of skills.slice(0, 14)) {
        ly = drawWrappedText(pdf, `— ${s}`, m, ly, leftW, 11.5, maxY);
      }
      ly += 12;
    }
    if (languages.length > 0) {
      ly = drawMainSectionTitle(pdf, 'Langues', m, ly, leftW, primary, accent, 'serif');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      ly = drawWrappedText(pdf, languages.join(' · '), m, ly, leftW, 12, maxY) + 12;
    }
    if (form.certifications) {
      ly = drawMainSectionTitle(pdf, 'Certifications', m, ly, leftW, primary, accent, 'serif');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.3);
      pdf.setTextColor(71, 85, 105);
      drawWrappedText(pdf, form.certifications, m, ly, leftW, 11.5, maxY);
    }

    if (form.experiences.some((e) => e.role || e.company || e.description)) {
      ry = drawMainSectionTitle(pdf, 'Expériences professionnelles', rightX, ry, rightW, primary, accent, 'serif');
      ry = drawExperiences(pdf, form, rightX, ry, rightW, maxY, primary, accent, false, onNewPage) + 12;
    }
    if (form.education.some((e) => e.degree || e.institution)) {
      ry = drawMainSectionTitle(pdf, 'Formation académique', rightX, ry, rightW, primary, accent, 'serif');
      ry = drawEducation(pdf, form, rightX, ry, rightW, maxY, primary, accent, onNewPage) + 12;
    }
    if (form.projects) {
      ry = drawMainSectionTitle(pdf, 'Projets & réalisations', rightX, ry, rightW, primary, accent, 'serif');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.7);
      pdf.setTextColor(71, 85, 105);
      drawWrappedText(pdf, form.projects, rightX, ry, rightW, 12, maxY, onNewPage);
    }
  } else {
    // --- LAYOUT 6: CLASSIQUE ATS ---
    const m = 48;
    const w = pageW - m * 2;
    const onNewPage = () => {
      pdf.addPage();
      return 48;
    };
    let y = 54;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(primary[0], primary[1], primary[2]);
    pdf.text(displayName, pageW / 2, y, { align: 'center' });
    y += 16;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(accent[0], accent[1], accent[2]);
    pdf.text(headline, pageW / 2, y, { align: 'center' });
    y += 14;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text([form.location, form.phone, form.email].filter(Boolean).join(' · '), pageW / 2, y, { align: 'center' });
    y += 14;
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.8);
    pdf.line(m, y, pageW - m, y);
    y += 22;

    if (form.summary) {
      y = drawMainSectionTitle(pdf, 'Profil professionnel', m, y, w, primary, accent, 'caps');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.2);
      pdf.setTextColor(51, 65, 85);
      y = drawWrappedText(pdf, form.summary, m, y, w, 13, maxY, onNewPage) + 14;
    }
    if (form.experiences.some((e) => e.role || e.company || e.description)) {
      y = drawMainSectionTitle(pdf, 'Expériences professionnelles', m, y, w, primary, accent, 'caps');
      y = drawExperiences(pdf, form, m, y, w, maxY, primary, accent, false, onNewPage) + 10;
    }
    if (form.education.some((e) => e.degree || e.institution)) {
      y = drawMainSectionTitle(pdf, 'Formations', m, y, w, primary, accent, 'caps');
      y = drawEducation(pdf, form, m, y, w, maxY, primary, accent, onNewPage) + 10;
    }
    if (form.skills) {
      y = drawMainSectionTitle(pdf, 'Compétences', m, y, w, primary, accent, 'caps');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(51, 65, 85);
      y = drawWrappedText(pdf, form.skills, m, y, w, 13, maxY, onNewPage) + 12;
    }
    if (form.languages) {
      y = drawMainSectionTitle(pdf, 'Langues', m, y, w, primary, accent, 'caps');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(51, 65, 85);
      y = drawWrappedText(pdf, form.languages, m, y, w, 13, maxY, onNewPage) + 12;
    }
    if (form.certifications) {
      y = drawMainSectionTitle(pdf, 'Certifications', m, y, w, primary, accent, 'caps');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(51, 65, 85);
      y = drawWrappedText(pdf, form.certifications, m, y, w, 13, maxY, onNewPage) + 12;
    }
    if (form.projects) {
      y = drawMainSectionTitle(pdf, 'Projets et réalisations', m, y, w, primary, accent, 'caps');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(51, 65, 85);
      drawWrappedText(pdf, form.projects, m, y, w, 13, maxY, onNewPage);
    }
  }

  pdf.save(`${slugifyCvName(form.fullName)}.pdf`);
}
