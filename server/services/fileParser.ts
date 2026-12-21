import mammoth from 'mammoth';
import path from 'path';

export interface ParsedUploadedFile {
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt';
  extractedText: string;
  base64Pdf?: string;
  mimeType: string;
  sizeBytes: number;
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);

export async function parseUploadedFile(file: Express.Multer.File): Promise<ParsedUploadedFile> {
  const originalName = path.basename(file.originalname || 'document');
  const ext = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error('Format non pris en charge. Veuillez importer un fichier PDF, DOCX ou TXT.');
  }

  if (ext === '.txt') {
    const text = file.buffer.toString('utf-8').trim();
    if (!text) {
      throw new Error('Le fichier texte importé est vide.');
    }
    return {
      fileName: originalName,
      fileType: 'txt',
      extractedText: text.slice(0, 60000),
      mimeType: 'text/plain',
      sizeBytes: file.size,
    };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = result.value.trim();
    if (!text) {
      throw new Error('Aucun texte lisible n’a été trouvé dans ce fichier Word (.docx).');
    }
    return {
      fileName: originalName,
      fileType: 'docx',
      extractedText: text.slice(0, 60000),
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: file.size,
    };
  }

  // PDF: send directly as base64 multimodal document when analyzing via Gemini
  return {
    fileName: originalName,
    fileType: 'pdf',
    extractedText: `[Document PDF importé : ${originalName} — ${(file.size / 1024).toFixed(1)} Ko]`,
    base64Pdf: file.buffer.toString('base64'),
    mimeType: 'application/pdf',
    sizeBytes: file.size,
  };
}
