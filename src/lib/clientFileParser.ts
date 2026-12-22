import type { ExtractedFileResponse } from './apiClient.ts';

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', ...TEXT_EXTENSIONS]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILENAME_LEN = 200;
const MAX_TEXT_CHARS = 60000;

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function normalizeFileName(name: string): string {
  const clean = (name || 'document').trim() || 'document';
  if (clean.length <= MAX_FILENAME_LEN) return clean;
  const ext = getExtension(clean);
  const stem = clean.slice(0, Math.max(1, MAX_FILENAME_LEN - ext.length));
  return `${stem}${ext}`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(''));
}

export async function parseFileInBrowser(file: File): Promise<ExtractedFileResponse> {
  if (!file || file.size === 0) {
    throw new Error('Le fichier sélectionné est vide.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Le fichier dépasse la limite maximale de 10 Mo.');
  }

  const fileName = normalizeFileName(file.name);
  const ext = getExtension(fileName);

  if (ext === '.doc') {
    throw new Error(
      'L’ancien format Word (.doc) n’est pas pris en charge. Veuillez l’enregistrer en .docx ou .pdf puis réessayer.',
    );
  }

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Format non pris en charge (${ext || 'inconnu'}). Veuillez importer un fichier PDF, DOCX, TXT, MD, CSV ou JSON.`,
    );
  }

  if (TEXT_EXTENSIONS.has(ext)) {
    const raw = (await file.text()).replace(/^\uFEFF/, '').trim();
    if (!raw) {
      throw new Error('Le fichier texte importé est vide.');
    }
    const mimeByExt: Record<string, string> = {
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.csv': 'text/csv',
      '.json': 'application/json',
    };
    return {
      fileName,
      fileType: 'txt',
      extractedText: raw.slice(0, MAX_TEXT_CHARS),
      mimeType: mimeByExt[ext] || 'text/plain',
      sizeBytes: file.size,
    };
  }

  if (ext === '.docx') {
    const arrayBuffer = await file.arrayBuffer();
    let text = '';
    try {
      const mammothModule = await import('mammoth');
      const extractRawText = mammothModule.extractRawText ?? mammothModule.default?.extractRawText;
      if (typeof extractRawText !== 'function') {
        throw new Error('Moteur DOCX indisponible.');
      }
      const result = await extractRawText({ arrayBuffer });
      text = (result.value || '').trim();
    } catch {
      throw new Error(
        'Impossible de lire ce fichier Word (.docx). Vérifiez qu’il n’est pas corrompu, protégé par mot de passe ou au format .doc renommé.',
      );
    }
    if (!text) {
      throw new Error(
        'Aucun texte lisible n’a été trouvé dans ce fichier Word (.docx). S’il contient uniquement des images, exportez-le en PDF ou copiez le texte.',
      );
    }
    return {
      fileName,
      fileType: 'docx',
      extractedText: text.slice(0, MAX_TEXT_CHARS),
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: file.size,
    };
  }

  // PDF validation and Base64 encoding for multimodal AI processing
  const arrayBuffer = await file.arrayBuffer();
  const headerSlice = new Uint8Array(arrayBuffer.slice(0, 1024));
  const headerStr = Array.from(headerSlice)
    .map((b) => String.fromCharCode(b))
    .join('');
  if (!headerStr.includes('%PDF-')) {
    throw new Error(
      'Ce fichier ne semble pas être un PDF valide. Vérifiez son format et réessayez.',
    );
  }

  return {
    fileName,
    fileType: 'pdf',
    extractedText: `[Document PDF importé : ${fileName} — ${(file.size / 1024).toFixed(1)} Ko]`,
    base64Pdf: arrayBufferToBase64(arrayBuffer),
    mimeType: 'application/pdf',
    sizeBytes: file.size,
  };
}
