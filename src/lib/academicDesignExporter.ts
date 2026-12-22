import { jsPDF } from 'jspdf';
import {
  getAcademicDesignMeta,
  getInstitutionInitials,
  parseAcademicHtmlBlocks,
  type AcademicColorPalette,
  type AcademicDesignId,
  type AcademicDocumentMeta,
} from './academicThemes.ts';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function slugifyAcademicName(title: string): string {
  return (
    `doc-${title || 'academique'}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'document-academique'
  );
}

function drawLogo(
  pdf: jsPDF,
  x: number,
  y: number,
  size: number,
  institution: string,
  accentHex: string,
  primaryHex: string,
  logoDataUrl?: string,
  inverted = false,
) {
  if (logoDataUrl) {
    try {
      const fmt = logoDataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(x, y, size, size, 4, 4, 'F');
      pdf.addImage(logoDataUrl, fmt, x + 2, y + 2, size - 4, size - 4);
      return;
    } catch {
      // Fallback to initials badge below
    }
  }
  const [ar, ag, ab] = hexToRgb(accentHex);
  const [pr, pg, pb] = hexToRgb(primaryHex);
  if (inverted) {
    pdf.setFillColor(ar, ag, ab);
    pdf.roundedRect(x, y, size, size, 5, 5, 'F');
    pdf.setTextColor(255, 255, 255);
  } else {
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(ar, ag, ab);
    pdf.setLineWidth(1);
    pdf.roundedRect(x, y, size, size, 5, 5, 'FD');
    pdf.setTextColor(pr, pg, pb);
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(Math.round(size * 0.34));
  pdf.text(getInstitutionInitials(institution), x + size / 2, y + size / 2 + size * 0.12, {
    align: 'center',
  });
}

function drawMetadataBox(
  pdf: jsPDF,
  x: number,
  y: number,
  w: number,
  meta: AcademicDocumentMeta,
  accentHex: string,
  primaryHex: string,
  inverted = false,
) {
  const rows: Array<[string, string]> = [
    ['PRÉSENTÉ PAR', meta.authorName || '[Nom et prénom]'],
    ...(meta.supervisor ? ([['SOUS LA DIRECTION DE', meta.supervisor]] as Array<[string, string]>) : []),
    ['NIVEAU / FILIÈRE', meta.academicLevel || '[À préciser]'],
    ['ANNÉE ACADÉMIQUE', meta.academicYear || '2025 – 2026'],
    ['NORME DE CITATION', meta.citationStyle || 'APA'],
  ];

  const colW = (w - 36) / 2;
  const rowCount = Math.ceil(rows.length / 2);
  const boxH = 26 + rowCount * 36;
  const [ar, ag, ab] = hexToRgb(accentHex);
  const [pr, pg, pb] = hexToRgb(primaryHex);

  if (inverted) {
    pdf.setFillColor(255, 255, 255);
    pdf.setGState(pdf.GState({ opacity: 0.08 }));
    pdf.roundedRect(x, y, w, boxH, 6, 6, 'F');
    pdf.setGState(pdf.GState({ opacity: 1 }));
    pdf.setDrawColor(255, 255, 255);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(x, y, w, boxH, 6, 6, 'S');
  } else {
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(ar, ag, ab);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(x, y, w, boxH, 6, 6, 'FD');
  }

  rows.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = x + 16 + col * (colW + 8);
    const ry = y + 22 + row * 36;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    if (inverted) pdf.setTextColor(210, 222, 240);
    else pdf.setTextColor(ar, ag, ab);
    pdf.text(label, rx, ry);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    if (inverted) pdf.setTextColor(255, 255, 255);
    else pdf.setTextColor(pr, pg, pb);
    const lines = pdf.splitTextToSize(value, colW) as string[];
    pdf.text(lines[0] || '', rx, ry + 13);
  });
}

function renderCoverPage(
  pdf: jsPDF,
  meta: AcademicDocumentMeta,
  design: AcademicDesignId,
  palette: AcademicColorPalette,
) {
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const [pr, pg, pb] = hexToRgb(palette.primary);
  const [ar, ag, ab] = hexToRgb(palette.accent);
  const [sr, sg, sb] = hexToRgb(palette.softBg);
  const [mr, mg, mb] = hexToRgb(palette.mutedText);
  const titleText = meta.title.trim() || 'Document académique';
  const institutionText = meta.institution.trim() || 'Établissement / Université';
  const fontName = getAcademicDesignMeta(design).usesSerif ? 'times' : 'helvetica';

  if (design === 'universite') {
    pdf.setFillColor(pr, pg, pb);
    pdf.rect(0, 0, pw, 128, 'F');
    pdf.setFillColor(ar, ag, ab);
    pdf.rect(0, 128, pw, 7, 'F');

    drawLogo(pdf, pw - 96, 40, 48, institutionText, palette.accent, palette.primary, meta.logoDataUrl, true);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(mr, mg, mb);
    pdf.text(institutionText.toUpperCase(), 48, 60, { maxWidth: pw - 165 });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(255, 255, 255);
    pdf.text(meta.docTypeLabel, 48, 82);

    // Center title frame
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(1);
    pdf.line(48, 250, pw - 48, 250);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(ar, ag, ab);
    pdf.text(meta.docTypeLabel.toUpperCase(), pw / 2, 290, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(26);
    pdf.setTextColor(pr, pg, pb);
    const titleLines = pdf.splitTextToSize(titleText, pw - 120) as string[];
    pdf.text(titleLines, pw / 2, 345, { align: 'center', lineHeightFactor: 1.25 });

    if (meta.problemStatement) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5);
      pdf.setTextColor(71, 85, 105);
      const probLines = pdf.splitTextToSize(meta.problemStatement, pw - 140) as string[];
      pdf.text(probLines.slice(0, 4), pw / 2, 345 + titleLines.length * 32 + 24, {
        align: 'center',
        lineHeightFactor: 1.45,
      });
    }
    pdf.line(48, 540, pw - 48, 540);
    drawMetadataBox(pdf, 48, 600, pw - 96, meta, palette.accent, palette.primary, false);
    return;
  }

  if (design === 'lmd_classique') {
    pdf.setDrawColor(pr, pg, pb);
    pdf.setLineWidth(1.5);
    pdf.rect(28, 28, pw - 56, ph - 56, 'S');
    pdf.setLineWidth(0.5);
    pdf.rect(34, 34, pw - 68, ph - 68, 'S');

    drawLogo(pdf, pw / 2 - 26, 72, 52, institutionText, palette.accent, palette.primary, meta.logoDataUrl, false);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(pr, pg, pb);
    pdf.text(institutionText.toUpperCase(), pw / 2, 152, { align: 'center', maxWidth: pw - 120 });
    pdf.setFont('times', 'italic');
    pdf.setFontSize(11);
    pdf.setTextColor(71, 85, 105);
    pdf.text(meta.academicLevel || 'Cycle LMD', pw / 2, 174, { align: 'center' });

    pdf.setDrawColor(ar, ag, ab);
    pdf.setLineWidth(1);
    pdf.line(pw / 2 - 70, 260, pw / 2 + 70, 260);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(ar, ag, ab);
    pdf.text(meta.docTypeLabel.toUpperCase(), pw / 2, 290, { align: 'center' });
    pdf.setFont('times', 'bold');
    pdf.setFontSize(26);
    pdf.setTextColor(pr, pg, pb);
    const titleLines = pdf.splitTextToSize(titleText, pw - 130) as string[];
    pdf.text(titleLines, pw / 2, 340, { align: 'center', lineHeightFactor: 1.3 });
    pdf.line(pw / 2 - 70, 340 + titleLines.length * 32 + 24, pw / 2 + 70, 340 + titleLines.length * 32 + 24);

    if (meta.problemStatement) {
      pdf.setFont('times', 'italic');
      pdf.setFontSize(11);
      pdf.setTextColor(71, 85, 105);
      const probLines = pdf.splitTextToSize(meta.problemStatement, pw - 150) as string[];
      pdf.text(probLines.slice(0, 4), pw / 2, 500, { align: 'center', lineHeightFactor: 1.4 });
    }
    drawMetadataBox(pdf, 58, 600, pw - 116, meta, palette.accent, palette.primary, false);
    return;
  }

  if (design === 'moderne_rapport') {
    const sideW = 180;
    pdf.setFillColor(pr, pg, pb);
    pdf.rect(0, 0, sideW, ph, 'F');
    drawLogo(pdf, 34, 48, 52, institutionText, palette.accent, palette.primary, meta.logoDataUrl, true);

    let sy = 560;
    const sideMeta = [
      ['ANNÉE ACADÉMIQUE', meta.academicYear || '2025 – 2026'],
      ['NORME', meta.citationStyle || 'APA'],
      ['NIVEAU', meta.academicLevel || '—'],
    ];
    for (const [k, v] of sideMeta) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(mr, mg, mb);
      pdf.text(k, 34, sy);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(255, 255, 255);
      pdf.text(pdf.splitTextToSize(v, sideW - 56) as string[], 34, sy + 15);
      sy += 56;
    }

    const rx = sideW + 38;
    const rw = pw - rx - 42;
    pdf.setFillColor(sr, sg, sb);
    pdf.roundedRect(rx, 175, Math.min(rw, 170), 22, 3, 3, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(ar, ag, ab);
    pdf.text(meta.docTypeLabel.toUpperCase(), rx + 10, 190);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(26);
    pdf.setTextColor(pr, pg, pb);
    const titleLines = pdf.splitTextToSize(titleText, rw) as string[];
    pdf.text(titleLines, rx, 250, { lineHeightFactor: 1.22 });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(institutionText, rx, 250 + titleLines.length * 32 + 16, { maxWidth: rw });

    if (meta.problemStatement) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10.5);
      pdf.setTextColor(100, 116, 139);
      const probLines = pdf.splitTextToSize(meta.problemStatement, rw) as string[];
      pdf.text(probLines.slice(0, 6), rx, 440, { lineHeightFactor: 1.45 });
    }

    pdf.setDrawColor(203, 213, 225);
    pdf.line(rx, 660, pw - 42, 660);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text('PRÉSENTÉ PAR', rx, 684);
    pdf.setFontSize(11);
    pdf.setTextColor(pr, pg, pb);
    pdf.text(meta.authorName || '[Nom et prénom]', rx, 702);
    if (meta.supervisor) {
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text('SOUS LA DIRECTION DE', rx, 730);
      pdf.setFontSize(10.5);
      pdf.setTextColor(pr, pg, pb);
      pdf.text(meta.supervisor, rx, 748);
    }
    return;
  }

  if (design === 'editorial_recherche') {
    pdf.setDrawColor(pr, pg, pb);
    pdf.setLineWidth(2.5);
    pdf.line(48, 56, pw - 48, 56);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.8);
    pdf.line(48, 86, pw - 48, 86);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(ar, ag, ab);
    pdf.text(meta.docTypeLabel.toUpperCase(), 48, 75);
    pdf.setTextColor(100, 116, 139);
    pdf.text(meta.academicYear || '2025 – 2026', pw - 48, 75, { align: 'right' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(institutionText, 48, 210);

    pdf.setFont('times', 'bold');
    pdf.setFontSize(30);
    pdf.setTextColor(pr, pg, pb);
    const titleLines = pdf.splitTextToSize(titleText, pw - 96) as string[];
    pdf.text(titleLines, 48, 260, { lineHeightFactor: 1.2 });

    if (meta.problemStatement) {
      pdf.setFont('times', 'italic');
      pdf.setFontSize(13);
      pdf.setTextColor(71, 85, 105);
      const probLines = pdf.splitTextToSize(`« ${meta.problemStatement} »`, pw - 120) as string[];
      pdf.text(probLines.slice(0, 5), 48, 260 + titleLines.length * 36 + 24, { lineHeightFactor: 1.45 });
    }

    pdf.setDrawColor(ar, ag, ab);
    pdf.setLineWidth(1);
    pdf.line(48, 650, pw - 48, 650);
    drawLogo(pdf, pw - 98, 672, 48, institutionText, palette.accent, palette.primary, meta.logoDataUrl, false);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(pr, pg, pb);
    pdf.text(meta.authorName || '[Nom et prénom]', 48, 690);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      [meta.academicLevel, meta.supervisor ? `Dir. : ${meta.supervisor}` : '', `Norme ${meta.citationStyle}`]
        .filter(Boolean)
        .join(' · '),
      48,
      708,
    );
    return;
  }

  if (design === 'prestige_soutenance') {
    pdf.setFillColor(pr, pg, pb);
    pdf.rect(0, 0, pw, ph, 'F');
    drawLogo(pdf, 48, 52, 50, institutionText, palette.accent, palette.primary, meta.logoDataUrl, true);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(mr, mg, mb);
    pdf.text(institutionText.toUpperCase(), pw - 48, 80, { align: 'right', maxWidth: pw - 180 });

    pdf.setFillColor(ar, ag, ab);
    pdf.rect(48, 240, 56, 4, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(mr, mg, mb);
    pdf.text(meta.docTypeLabel.toUpperCase(), 48, 272);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(28);
    pdf.setTextColor(255, 255, 255);
    const titleLines = pdf.splitTextToSize(titleText, pw - 96) as string[];
    pdf.text(titleLines, 48, 322, { lineHeightFactor: 1.24 });

    if (meta.problemStatement) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      pdf.setTextColor(220, 228, 240);
      const probLines = pdf.splitTextToSize(meta.problemStatement, pw - 110) as string[];
      pdf.text(probLines.slice(0, 5), 48, 322 + titleLines.length * 34 + 26, { lineHeightFactor: 1.45 });
    }
    drawMetadataBox(pdf, 48, 600, pw - 96, meta, palette.accent, palette.primary, true);
    return;
  }

  // epure_synthese
  pdf.setFillColor(ar, ag, ab);
  pdf.rect(48, 175, 5, 165, 'F');
  drawLogo(pdf, pw - 98, 52, 48, institutionText, palette.accent, palette.primary, meta.logoDataUrl, false);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(ar, ag, ab);
  pdf.text(`${meta.docTypeLabel.toUpperCase()} · ${institutionText}`, 70, 200, { maxWidth: pw - 160 });

  pdf.setFont(fontName, 'bold');
  pdf.setFontSize(27);
  pdf.setTextColor(pr, pg, pb);
  const titleLines = pdf.splitTextToSize(titleText, pw - 125) as string[];
  pdf.text(titleLines, 70, 245, { lineHeightFactor: 1.24 });

  if (meta.problemStatement) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(71, 85, 105);
    const probLines = pdf.splitTextToSize(meta.problemStatement, pw - 135) as string[];
    pdf.text(probLines.slice(0, 6), 70, 390, { lineHeightFactor: 1.5 });
  }
  drawMetadataBox(pdf, 48, 600, pw - 96, meta, palette.accent, palette.primary, false);
}

export function exportDesignedAcademicPdf(options: {
  meta: AcademicDocumentMeta;
  design: AcademicDesignId;
  palette: AcademicColorPalette;
  outline: string[];
  contentHtml: string;
}): void {
  const { meta, design, palette, outline, contentHtml } = options;
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const marginX = 52;
  const contentW = pw - marginX * 2;
  const topY = 66;
  const bottomLimit = ph - 58;
  const [pr, pg, pb] = hexToRgb(palette.primary);
  const [ar, ag, ab] = hexToRgb(palette.accent);
  const [sr, sg, sb] = hexToRgb(palette.softBg);
  const fontFamily = getAcademicDesignMeta(design).usesSerif ? 'times' : 'helvetica';

  // Page 1: Cover page
  renderCoverPage(pdf, meta, design, palette);

  let y = topY;
  const startNewPage = () => {
    pdf.addPage();
    y = topY;
  };
  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      startNewPage();
    }
  };

  // Optional Page 2: Outline / Sommaire
  if (outline.length > 0) {
    startNewPage();
    pdf.setFillColor(ar, ag, ab);
    pdf.rect(marginX, y - 6, 4, 22, 'F');
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(17);
    pdf.setTextColor(pr, pg, pb);
    pdf.text('Sommaire / Plan structuré', marginX + 14, y + 11);
    y += 40;

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.75);
    pdf.line(marginX, y - 12, pw - marginX, y - 12);

    outline.forEach((item, idx) => {
      const text = `${idx + 1}. ${item}`;
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(10.5);
      const lines = pdf.splitTextToSize(text, contentW - 12) as string[];
      ensureSpace(lines.length * 16 + 10);
      pdf.setTextColor(30, 41, 59);
      pdf.text(lines, marginX + 6, y, { lineHeightFactor: 1.45 });
      y += lines.length * 15 + 10;
    });
  }

  // Content pages
  const blocks = parseAcademicHtmlBlocks(contentHtml);
  if (blocks.length > 0) {
    startNewPage();
    for (const block of blocks) {
      if (block.type === 'h1') {
        ensureSpace(44);
        y += 8;
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(16);
        pdf.setTextColor(pr, pg, pb);
        const lines = pdf.splitTextToSize(block.text, contentW) as string[];
        pdf.text(lines, marginX, y, { lineHeightFactor: 1.25 });
        y += lines.length * 20;
        pdf.setDrawColor(ar, ag, ab);
        pdf.setLineWidth(1.2);
        pdf.line(marginX, y - 4, marginX + 60, y - 4);
        y += 12;
      } else if (block.type === 'h2') {
        ensureSpace(36);
        y += 8;
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(13);
        pdf.setTextColor(pr, pg, pb);
        const lines = pdf.splitTextToSize(block.text, contentW) as string[];
        pdf.text(lines, marginX, y, { lineHeightFactor: 1.25 });
        y += lines.length * 16;
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.75);
        pdf.line(marginX, y - 2, pw - marginX, y - 2);
        y += 10;
      } else if (block.type === 'h3') {
        ensureSpace(26);
        y += 5;
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(ar, ag, ab);
        const lines = pdf.splitTextToSize(block.text, contentW) as string[];
        pdf.text(lines, marginX, y, { lineHeightFactor: 1.3 });
        y += lines.length * 14 + 6;
      } else if (block.type === 'p') {
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(10.5);
        pdf.setTextColor(30, 41, 59);
        const lines = pdf.splitTextToSize(block.text, contentW) as string[];
        for (const line of lines) {
          ensureSpace(16);
          pdf.text(line, marginX, y);
          y += 15;
        }
        y += 6;
      } else if (block.type === 'blockquote') {
        pdf.setFont(fontFamily, 'italic');
        pdf.setFontSize(10);
        const lines = pdf.splitTextToSize(block.text, contentW - 24) as string[];
        const bh = lines.length * 14 + 16;
        ensureSpace(bh + 8);
        pdf.setFillColor(sr, sg, sb);
        pdf.rect(marginX, y - 10, contentW, bh, 'F');
        pdf.setFillColor(ar, ag, ab);
        pdf.rect(marginX, y - 10, 3, bh, 'F');
        pdf.setTextColor(51, 65, 85);
        pdf.text(lines, marginX + 14, y + 3, { lineHeightFactor: 1.4 });
        y += bh + 6;
      } else if (block.type === 'ul' || block.type === 'ol') {
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(30, 41, 59);
        block.items.forEach((item, idx) => {
          const marker = block.type === 'ol' ? `${idx + 1}.` : '•';
          const lines = pdf.splitTextToSize(item, contentW - 20) as string[];
          ensureSpace(lines.length * 14 + 4);
          pdf.setTextColor(ar, ag, ab);
          pdf.setFont(fontFamily, 'bold');
          pdf.text(marker, marginX + 4, y);
          pdf.setTextColor(30, 41, 59);
          pdf.setFont(fontFamily, 'normal');
          pdf.text(lines, marginX + 18, y, { lineHeightFactor: 1.38 });
          y += lines.length * 14 + 4;
        });
        y += 5;
      } else if (block.type === 'table') {
        const colCount = Math.max(
          block.headers.length,
          ...block.rows.map((r) => r.length),
          1,
        );
        const colW = contentW / colCount;
        if (block.headers.length > 0) {
          ensureSpace(28);
          pdf.setFillColor(pr, pg, pb);
          pdf.rect(marginX, y - 12, contentW, 22, 'F');
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8.5);
          pdf.setTextColor(255, 255, 255);
          block.headers.forEach((h, c) => {
            const hl = pdf.splitTextToSize(h, colW - 10) as string[];
            pdf.text(hl[0] || '', marginX + c * colW + 5, y + 2);
          });
          y += 14;
        }
        block.rows.forEach((row, rIdx) => {
          const maxLines = Math.max(
            1,
            ...row.map((cell) => (pdf.splitTextToSize(cell, colW - 10) as string[]).length),
          );
          const rowH = maxLines * 12 + 10;
          ensureSpace(rowH + 4);
          if (rIdx % 2 === 1) {
            pdf.setFillColor(248, 250, 252);
            pdf.rect(marginX, y - 4, contentW, rowH, 'F');
          }
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.5);
          pdf.rect(marginX, y - 4, contentW, rowH, 'S');
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8.5);
          pdf.setTextColor(30, 41, 59);
          row.forEach((cell, c) => {
            const cl = pdf.splitTextToSize(cell, colW - 10) as string[];
            pdf.text(cl, marginX + c * colW + 5, y + 7, { lineHeightFactor: 1.3 });
          });
          y += rowH;
        });
        y += 12;
      }
    }
  }

  // Running headers & page numbers on all pages after the cover
  const totalPages = pdf.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.6);
    pdf.line(marginX, 42, pw - marginX, 42);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text((meta.title || meta.docTypeLabel).slice(0, 68), marginX, 34);
    pdf.text(meta.docTypeLabel, pw - marginX, 34, { align: 'right' });

    pdf.line(marginX, ph - 40, pw - marginX, ph - 40);
    pdf.text(meta.institution || 'DOCUMIND AI', marginX, ph - 26);
    pdf.text(`Page ${p} / ${totalPages}`, pw - marginX, ph - 26, { align: 'right' });
  }

  pdf.save(`${slugifyAcademicName(meta.title || meta.docTypeLabel)}.pdf`);
}
