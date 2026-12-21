import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import { htmlToPlainText } from './sanitizeHtml.ts';

function slugifyFileName(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'document-documind'
  );
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAsTxt(title: string, html: string): void {
  const plain = htmlToPlainText(html);
  const blob = new Blob([`${title}\n${'='.repeat(Math.min(title.length, 60))}\n\n${plain}`], {
    type: 'text/plain;charset=utf-8',
  });
  triggerDownload(blob, `${slugifyFileName(title)}.txt`);
}

export async function exportAsDocx(title: string, html: string): Promise<void> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html || '<p></p>', 'text/html');
  const children: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 240 },
    }),
  ];

  const blocks = Array.from(parsed.body.children);
  if (blocks.length === 0) {
    const plain = htmlToPlainText(html);
    for (const line of plain.split('\n')) {
      if (line.trim()) {
        children.push(new Paragraph({ text: line.trim(), spacing: { after: 120 } }));
      }
    }
  } else {
    for (const el of blocks) {
      const tag = el.tagName;
      const text = (el.textContent || '').trim();
      if (!text) continue;

      if (tag === 'H1') {
        children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } }));
      } else if (tag === 'H2') {
        children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
      } else if (tag === 'H3' || tag === 'H4') {
        children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_3, spacing: { before: 160, after: 80 } }));
      } else if (tag === 'UL' || tag === 'OL') {
        const items = Array.from(el.querySelectorAll('li'));
        items.forEach((li, idx) => {
          const itemText = (li.textContent || '').trim();
          if (!itemText) return;
          children.push(
            new Paragraph({
              children: [new TextRun({ text: tag === 'OL' ? `${idx + 1}. ${itemText}` : `• ${itemText}` })],
              indent: { left: 360 },
              spacing: { after: 80 },
            }),
          );
        });
      } else if (tag === 'TABLE') {
        const rows = Array.from(el.querySelectorAll('tr'));
        rows.forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th, td'))
            .map((c) => (c.textContent || '').trim())
            .join('  |  ');
          if (cells) {
            children.push(new Paragraph({ text: cells, spacing: { after: 80 } }));
          }
        });
      } else {
        children.push(new Paragraph({ text, spacing: { after: 120 } }));
      }
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${slugifyFileName(title)}.docx`);
}

export function exportAsPdf(title: string, html: string): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (heightNeeded: number) => {
    if (y + heightNeeded > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  // Subtle midnight blue top accent rule
  pdf.setFillColor(10, 17, 40);
  pdf.rect(margin, y, maxWidth, 3, 'F');
  y += 22;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(10, 17, 40);
  const titleLines = pdf.splitTextToSize(title, maxWidth) as string[];
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 22 + 12;

  const parser = new DOMParser();
  const parsed = parser.parseFromString(html || '<p></p>', 'text/html');
  const blocks = Array.from(parsed.body.children);

  const renderLines = (text: string, fontSize: number, bold: boolean, color: [number, number, number], extraAfter = 8) => {
    const cleaned = text.trim();
    if (!cleaned) return;
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(color[0], color[1], color[2]);
    const lines = pdf.splitTextToSize(cleaned, maxWidth) as string[];
    const lineHeight = fontSize * 1.45;
    for (const line of lines) {
      ensureSpace(lineHeight);
      pdf.text(line, margin, y);
      y += lineHeight;
    }
    y += extraAfter;
  };

  if (blocks.length === 0) {
    renderLines(htmlToPlainText(html), 10.5, false, [30, 41, 59], 8);
  } else {
    for (const el of blocks) {
      const tag = el.tagName;
      if (tag === 'H1') {
        y += 6;
        renderLines(el.textContent || '', 14, true, [10, 17, 40], 6);
      } else if (tag === 'H2') {
        y += 6;
        renderLines(el.textContent || '', 12, true, [29, 78, 216], 5);
      } else if (tag === 'H3' || tag === 'H4') {
        renderLines(el.textContent || '', 11, true, [15, 23, 42], 4);
      } else if (tag === 'UL' || tag === 'OL') {
        const items = Array.from(el.querySelectorAll('li'));
        items.forEach((li, idx) => {
          const prefix = tag === 'OL' ? `${idx + 1}. ` : '• ';
          renderLines(`${prefix}${(li.textContent || '').trim()}`, 10.5, false, [30, 41, 59], 4);
        });
        y += 4;
      } else if (tag === 'TABLE') {
        const rows = Array.from(el.querySelectorAll('tr'));
        rows.forEach((tr, rowIdx) => {
          const cells = Array.from(tr.querySelectorAll('th, td'))
            .map((c) => (c.textContent || '').trim())
            .join(' | ');
          renderLines(cells, 9.5, rowIdx === 0, rowIdx === 0 ? [10, 17, 40] : [51, 65, 85], 4);
        });
        y += 6;
      } else {
        renderLines(el.textContent || '', 10.5, false, [30, 41, 59], 7);
      }
    }
  }

  // Quiet footer
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`DOCUMIND AI — Page ${i}/${totalPages}`, margin, pageHeight - 24);
  }

  pdf.save(`${slugifyFileName(title)}.pdf`);
}
