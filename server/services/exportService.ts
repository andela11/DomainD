import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';

export interface ExportOptions {
  title: string;
  html: string;
  margin?: 'normal' | 'narrow' | 'wide';
  fontFamily?: 'sans' | 'serif';
  includeHeader?: boolean;
  includePageNumbers?: boolean;
}

interface ParsedBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'ul' | 'ol' | 'blockquote' | 'table';
  text?: string;
  items?: string[];
  rows?: string[][];
}

function decodeEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(raw: string): string {
  return decodeEntities(raw.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''));
}

/**
 * Lightweight, safe HTML block parser on the server (no DOM/jsdom required).
 * Extracts headings, paragraphs, lists, blockquotes, and tables cleanly.
 */
function parseHtmlBlocks(html: string): ParsedBlock[] {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  if (!cleaned) return [];

  const blocks: ParsedBlock[] = [];
  const blockRegex = /<(h1|h2|h3|h4|p|ul|ol|blockquote|table)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(cleaned)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const text = stripTags(inner);
      if (text) blocks.push({ type: tag === 'h4' ? 'h3' : (tag as 'h1' | 'h2' | 'h3'), text });
    } else if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const text = stripTags(liMatch[1]);
        if (text) items.push(text);
      }
      if (items.length > 0) blocks.push({ type: tag, items });
    } else if (tag === 'table') {
      const rows: string[][] = [];
      const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRegex.exec(inner)) !== null) {
        const cells: string[] = [];
        const cellRegex = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
        let cellMatch: RegExpExecArray | null;
        while ((cellMatch = cellRegex.exec(trMatch[1])) !== null) {
          cells.push(stripTags(cellMatch[2]));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) blocks.push({ type: 'table', rows });
    } else if (tag === 'blockquote') {
      const text = stripTags(inner);
      if (text) blocks.push({ type: 'blockquote', text });
    } else {
      const text = stripTags(inner);
      if (text) blocks.push({ type: 'p', text });
    }
  }

  if (blocks.length === 0) {
    const plain = stripTags(cleaned);
    if (plain) {
      for (const line of plain.split(/\n+/)) {
        if (line.trim()) blocks.push({ type: 'p', text: line.trim() });
      }
    }
  }

  return blocks;
}

export function slugifyExportName(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'document-documind'
  );
}

export function generatePdfBuffer(options: ExportOptions): Buffer {
  const {
    title,
    html,
    margin = 'normal',
    fontFamily = 'sans',
    includeHeader = true,
    includePageNumbers = true,
  } = options;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const m = margin === 'narrow' ? 36 : margin === 'wide' ? 68 : 50;
  const maxWidth = pageWidth - m * 2;
  const pdfFont = fontFamily === 'serif' ? 'times' : 'helvetica';
  let y = m;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - m - 18) {
      pdf.addPage();
      y = m;
    }
  };

  // Midnight blue header rule
  pdf.setFillColor(10, 17, 40);
  pdf.rect(m, y, maxWidth, 3, 'F');
  y += 22;

  // Title
  pdf.setFont(pdfFont, 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(10, 17, 40);
  const titleLines = pdf.splitTextToSize(title || 'Document DOCUMIND AI', maxWidth) as string[];
  pdf.text(titleLines, m, y);
  y += titleLines.length * 22 + 12;

  const blocks = parseHtmlBlocks(html);

  const writeTextBlock = (
    text: string,
    size: number,
    style: 'normal' | 'bold' | 'italic',
    color: [number, number, number],
    spaceBefore = 0,
    spaceAfter = 8,
    indent = 0,
  ) => {
    y += spaceBefore;
    pdf.setFont(pdfFont, style);
    pdf.setFontSize(size);
    pdf.setTextColor(color[0], color[1], color[2]);
    const lines = pdf.splitTextToSize(text, maxWidth - indent) as string[];
    const lh = size * 1.48;
    for (const line of lines) {
      ensureSpace(lh);
      pdf.text(line, m + indent, y);
      y += lh;
    }
    y += spaceAfter;
  };

  for (const b of blocks) {
    if (b.type === 'h1' && b.text) {
      writeTextBlock(b.text, 14.5, 'bold', [10, 17, 40], 10, 6);
    } else if (b.type === 'h2' && b.text) {
      ensureSpace(28);
      writeTextBlock(b.text, 12.5, 'bold', [29, 78, 216], 10, 5);
    } else if (b.type === 'h3' && b.text) {
      writeTextBlock(b.text, 11, 'bold', [15, 23, 42], 6, 4);
    } else if (b.type === 'blockquote' && b.text) {
      ensureSpace(28);
      const lines = pdf.splitTextToSize(b.text, maxWidth - 20) as string[];
      const boxHeight = lines.length * 15 + 14;
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(203, 213, 225);
      pdf.rect(m, y - 9, maxWidth, boxHeight, 'FD');
      pdf.setFont(pdfFont, 'italic');
      pdf.setFontSize(10);
      pdf.setTextColor(51, 65, 85);
      lines.forEach((line, idx) => {
        pdf.text(line, m + 10, y + 3 + idx * 15);
      });
      y += boxHeight + 4;
    } else if ((b.type === 'ul' || b.type === 'ol') && b.items) {
      b.items.forEach((item, idx) => {
        const prefix = b.type === 'ol' ? `${idx + 1}. ` : '• ';
        writeTextBlock(`${prefix}${item}`, 10.5, 'normal', [30, 41, 59], 0, 3, 12);
      });
      y += 5;
    } else if (b.type === 'table' && b.rows && b.rows.length > 0) {
      const colCount = Math.max(...b.rows.map((r) => r.length));
      const colWidth = maxWidth / colCount;
      b.rows.forEach((row, rIdx) => {
        const wrappedCells = row.map((cell) => pdf.splitTextToSize(cell || '', colWidth - 10) as string[]);
        const maxLines = Math.max(1, ...wrappedCells.map((c) => c.length));
        const rowHeight = maxLines * 13 + 10;
        ensureSpace(rowHeight);

        if (rIdx === 0) {
          pdf.setFillColor(241, 245, 249);
          pdf.rect(m, y - 10, maxWidth, rowHeight, 'F');
        }
        pdf.setDrawColor(203, 213, 225);
        pdf.setFont(pdfFont, rIdx === 0 ? 'bold' : 'normal');
        pdf.setFontSize(9.5);
        pdf.setTextColor(rIdx === 0 ? 10 : 51, rIdx === 0 ? 17 : 65, rIdx === 0 ? 40 : 85);

        for (let cIdx = 0; cIdx < colCount; cIdx++) {
          const x = m + cIdx * colWidth;
          pdf.rect(x, y - 10, colWidth, rowHeight, 'S');
          const lines = wrappedCells[cIdx] || [''];
          lines.forEach((line, lIdx) => {
            pdf.text(line, x + 5, y + 2 + lIdx * 13);
          });
        }
        y += rowHeight;
      });
      y += 10;
    } else if (b.text) {
      writeTextBlock(b.text, 10.5, 'normal', [30, 41, 59], 0, 8);
    }
  }

  // Headers & Footers with pagination
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFont(pdfFont, 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    if (includeHeader && i > 1) {
      pdf.text(title.slice(0, 70), m, 24);
    }
    if (includePageNumbers) {
      pdf.text(`DOCUMIND AI`, m, pageHeight - 22);
      pdf.text(`Page ${i} / ${totalPages}`, pageWidth - m, pageHeight - 22, { align: 'right' });
    }
  }

  return Buffer.from(pdf.output('arraybuffer'));
}

export async function generateDocxBuffer(options: ExportOptions): Promise<Buffer> {
  const {
    title,
    html,
    margin = 'normal',
    fontFamily = 'sans',
    includeHeader = true,
    includePageNumbers = true,
  } = options;

  const fontName = fontFamily === 'serif' ? 'Georgia' : 'Calibri';
  const marginTwips = margin === 'narrow' ? 720 : margin === 'wide' ? 1440 : 1080;
  const blocks = parseHtmlBlocks(html);

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      children: [
        new TextRun({
          text: title || 'Document DOCUMIND AI',
          bold: true,
          size: 36,
          color: '0A1128',
          font: fontName,
        }),
      ],
      heading: HeadingLevel.TITLE,
      spacing: { after: 260 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: '2563EB', space: 6 },
      },
    }),
  ];

  for (const b of blocks) {
    if (b.type === 'h1' && b.text) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: b.text, bold: true, size: 28, color: '0A1128', font: fontName })],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 260, after: 120 },
        }),
      );
    } else if (b.type === 'h2' && b.text) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: b.text, bold: true, size: 24, color: '1D4ED8', font: fontName })],
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 220, after: 100 },
        }),
      );
    } else if (b.type === 'h3' && b.text) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: b.text, bold: true, size: 22, color: '0F172A', font: fontName })],
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 160, after: 80 },
        }),
      );
    } else if (b.type === 'blockquote' && b.text) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: b.text, italics: true, size: 21, color: '334155', font: fontName })],
          indent: { left: 480, right: 240 },
          shading: { fill: 'F8FAFC' },
          spacing: { before: 120, after: 120 },
        }),
      );
    } else if ((b.type === 'ul' || b.type === 'ol') && b.items) {
      b.items.forEach((item, idx) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: b.type === 'ol' ? `${idx + 1}. ${item}` : `• ${item}`,
                size: 21,
                color: '1E293B',
                font: fontName,
              }),
            ],
            indent: { left: 420 },
            spacing: { after: 70 },
          }),
        );
      });
    } else if (b.type === 'table' && b.rows && b.rows.length > 0) {
      const colCount = Math.max(...b.rows.map((r) => r.length));
      const docxRows = b.rows.map(
        (row, rIdx) =>
          new TableRow({
            children: Array.from({ length: colCount }, (_, cIdx) => {
              const cellText = row[cIdx] || '';
              return new TableCell({
                shading: rIdx === 0 ? { fill: 'F1F5F9' } : undefined,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: cellText,
                        bold: rIdx === 0,
                        size: 20,
                        color: rIdx === 0 ? '0A1128' : '334155',
                        font: fontName,
                      }),
                    ],
                  }),
                ],
              });
            }),
          }),
      );
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: docxRows,
        }),
      );
      children.push(new Paragraph({ text: '', spacing: { after: 140 } }));
    } else if (b.text) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: b.text, size: 21, color: '1E293B', font: fontName })],
          spacing: { after: 140 },
        }),
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: marginTwips,
              right: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
            },
          },
        },
        headers: includeHeader
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: title.slice(0, 60),
                        size: 16,
                        color: '64748B',
                        font: fontName,
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        footers: includePageNumbers
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({ text: 'DOCUMIND AI — Page ', size: 16, color: '64748B', font: fontName }),
                      new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B', font: fontName }),
                      new TextRun({ text: ' / ', size: 16, color: '64748B', font: fontName }),
                      new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '64748B', font: fontName }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
