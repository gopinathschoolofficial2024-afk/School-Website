import { compressImageForUpload, fileToDataUrl } from './imageCompress';
import type { UploadedFilePayload } from '../services/api/types';

export const PHOTO_MAX_BYTES = 100 * 1024; // 100 KB
export const DOC_IMAGE_MAX_BYTES = 300 * 1024; // 300 KB
export const DOC_PDF_MAX_BYTES = 500 * 1024; // 500 KB

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

async function compressTightly(
  file: File,
  maxBytes: number,
  initialMaxWidth: number
): Promise<File> {
  let candidate = await compressImageForUpload(file, initialMaxWidth, maxBytes);
  if (candidate.size <= maxBytes) return candidate;

  // Step down resolution further if needed to meet strict 100KB / 300KB budget
  const widths = [
    Math.round(initialMaxWidth * 0.65),
    Math.round(initialMaxWidth * 0.45),
    Math.round(initialMaxWidth * 0.3),
    320,
  ];
  for (const w of widths) {
    candidate = await compressImageForUpload(file, Math.max(200, w), maxBytes);
    if (candidate.size <= maxBytes) return candidate;
  }
  return candidate;
}

/**
 * Compresses and validates a passport photo (JPG/PNG/WebP, max 100 KB after compression).
 */
export async function preparePassportPhoto(
  file: File,
  maxBytes = PHOTO_MAX_BYTES
): Promise<UploadedFilePayload> {
  if (!IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Passport photo must be a JPG, PNG, or WebP image.');
  }
  if (file.size === 0) {
    throw new Error('The selected photo file appears to be empty.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Original photo is too large (max 10 MB before compression).');
  }

  const processed =
    file.size <= maxBytes ? file : await compressTightly(file, maxBytes, 600);

  if (processed.size > maxBytes) {
    throw new Error(
      `Photo could not be compressed below ${Math.round(maxBytes / 1024)} KB (got ${formatFileSize(processed.size)}). Please choose a smaller image.`
    );
  }

  const dataUrl = await fileToDataUrl(processed);
  return {
    id: `photo-${Date.now()}`,
    docId: 'photo',
    fileName: processed.name,
    mimeType: processed.type,
    sizeBytes: processed.size,
    dataUrl,
  };
}

/**
 * Compresses image documents (max 300 KB) or validates PDF documents (max 500 KB).
 */
export async function prepareAdmissionDocument(
  file: File,
  docId: string,
  allowPdf = true,
  imageMaxBytes = DOC_IMAGE_MAX_BYTES,
  pdfMaxBytes = DOC_PDF_MAX_BYTES
): Promise<UploadedFilePayload> {
  if (file.size === 0) {
    throw new Error('The selected file appears to be empty.');
  }

  if (file.type === 'application/pdf') {
    if (!allowPdf) {
      throw new Error('Only image files (JPG, PNG, WebP) are allowed for this field.');
    }
    if (file.size > pdfMaxBytes) {
      throw new Error(
        `PDF size (${formatFileSize(file.size)}) exceeds the ${Math.round(pdfMaxBytes / 1024)} KB limit. Please compress the PDF and try again.`
      );
    }
    const dataUrl = await fileToDataUrl(file);
    return {
      id: `${docId}-${Date.now()}`,
      docId,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      dataUrl,
    };
  }

  if (!IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      allowPdf
        ? 'Only JPG, PNG, WebP images or PDF files are allowed.'
        : 'Only JPG, PNG, or WebP images are allowed.'
    );
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Original image is too large (max 12 MB before compression).');
  }

  const processed =
    file.size <= imageMaxBytes ? file : await compressTightly(file, imageMaxBytes, 1400);

  if (processed.size > imageMaxBytes) {
    throw new Error(
      `Image could not be compressed below ${Math.round(imageMaxBytes / 1024)} KB (got ${formatFileSize(processed.size)}). Please upload a smaller scan.`
    );
  }

  const dataUrl = await fileToDataUrl(processed);
  return {
    id: `${docId}-${Date.now()}`,
    docId,
    fileName: processed.name,
    mimeType: processed.type,
    sizeBytes: processed.size,
    dataUrl,
  };
}
