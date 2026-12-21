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

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', ...TEXT_EXTENSIONS]);
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_FILENAME_LEN = 200;

function normalizeFileName(name: string): string {
  if (name.length <= MAX_FILENAME_LEN) return name;
  const ext = path.extname(name);
  const stem = name.slice(0, Math.max(1, MAX_FILENAME_LEN - ext.length));
  return `${stem}${ext}`;
}

function decodeUploadedFileName(rawName: string): string {
  const base = path.basename(rawName || 'document');
  // Multer parses multipart filenames using latin1 by default; recover UTF-8 accents when present
  if (/[\u00C0-\u00FF]/.test(base) && !base.includes('\uFFFD')) {
    try {
      const decoded = Buffer.from(base, 'latin1').toString('utf8');
      if (!decoded.includes('\uFFFD')) {
        return normalizeFileName(decoded);
      }
    } catch {
      return normalizeFileName(base);
    }
  }
  return normalizeFileName(base);
}

class FileValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'FileValidationError';
  }
}

export async function parseUploadedFile(file: Express.Multer.File): Promise<ParsedUploadedFile> {
  const originalName = decodeUploadedFileName(file.originalname || 'document');
  const ext = path.extname(originalName).toLowerCase();

  if (!file.buffer || file.buffer.length === 0) {
    throw new FileValidationError('Le fichier importé est vide.');
  }

  if (ext === '.doc') {
    throw new FileValidationError(
      'L’ancien format Word (.doc) n’est pas pris en charge. Veuillez l’enregistrer en .docx ou .pdf puis réessayer.',
    );
  }

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new FileValidationError(
      `Format non pris en charge (${ext || 'inconnu'}). Veuillez importer un fichier PDF, DOCX, TXT, MD, CSV ou JSON.`,
    );
  }

  if (TEXT_EXTENSIONS.has(ext)) {
    const raw = file.buffer.toString('utf-8').replace(/^\uFEFF/, '').trim();
    if (!raw) {
      throw new FileValidationError('Le fichier texte importé est vide.');
    }
    const mimeByExt: Record<string, string> = {
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.csv': 'text/csv',
      '.json': 'application/json',
    };
    return {
      fileName: originalName,
      fileType: 'txt',
      extractedText: raw.slice(0, 60000),
      mimeType: mimeByExt[ext] || 'text/plain',
      sizeBytes: file.size || file.buffer.length,
    };
  }

  if (ext === '.docx') {
    let text = '';
    try {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      text = result.value.trim();
    } catch {
      throw new FileValidationError(
        'Impossible de lire ce fichier Word (.docx). Vérifiez qu’il n’est pas corrompu, protégé par mot de passe ou au format .doc renommé.',
      );
    }
    if (!text) {
      throw new FileValidationError(
        'Aucun texte lisible n’a été trouvé dans ce fichier Word (.docx). S’il contient uniquement des images, exportez-le en PDF ou copiez le texte.',
      );
    }
    return {
      fileName: originalName,
      fileType: 'docx',
      extractedText: text.slice(0, 60000),
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: file.size || file.buffer.length,
    };
  }

  // PDF validation
  if (file.buffer.length > MAX_PDF_BYTES) {
    throw new FileValidationError('Le fichier PDF dépasse la limite maximale de 10 Mo.');
  }
  // Per PDF spec, %PDF- header may appear anywhere in the first 1024 bytes
  const headerWindow = file.buffer.subarray(0, 1024).toString('latin1');
  if (!headerWindow.includes('%PDF-')) {
    throw new FileValidationError(
      'Ce fichier ne semble pas être un PDF valide. Vérifiez son format et réessayez.',
    );
  }

  return {
    fileName: originalName,
    fileType: 'pdf',
    extractedText: `[Document PDF importé : ${originalName} — ${((file.size || file.buffer.length) / 1024).toFixed(1)} Ko]`,
    base64Pdf: file.buffer.toString('base64'),
    mimeType: 'application/pdf',
    sizeBytes: file.size || file.buffer.length,
  };
}
