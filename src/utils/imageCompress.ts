const ALLOWED_UPLOAD_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateUploadFile(file: File): string | null {
  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    return 'Only JPG, PNG, WebP images and PDF files are allowed.';
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    return 'File size must be between 1 byte and 5 MB.';
  }
  return null;
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageForUpload(
  file: File,
  maxWidth = 1600,
  maxBytes = 300 * 1024
): Promise<File> {
  if (file.type === 'application/pdf') return file;
  if (!file.type.startsWith('image/')) return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to decode image'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    const naturalW = img.naturalWidth || maxWidth;
    const naturalH = img.naturalHeight || maxWidth;
    let targetWidth = Math.min(naturalW, maxWidth);
    let targetHeight = Math.round((naturalH / naturalW) * targetWidth);

    const encode = (w: number, h: number, quality: number): Promise<Blob | null> => {
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return new Promise((resolve) => {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              canvas.toBlob((jpg) => resolve(jpg), 'image/jpeg', quality);
            }
          },
          'image/webp',
          quality
        );
      });
    };

    const qualities = [0.85, 0.76, 0.68, 0.58, 0.48, 0.38];
    let bestBlob: Blob | null = null;
    for (const q of qualities) {
      const b = await encode(targetWidth, targetHeight, q);
      if (!b) continue;
      bestBlob = b;
      if (b.size <= maxBytes) break;
    }

    if (bestBlob && bestBlob.size > maxBytes && targetWidth > 960) {
      targetWidth = Math.round(targetWidth * 0.75);
      targetHeight = Math.round(targetHeight * 0.75);
      for (const q of [0.72, 0.58, 0.46]) {
        const b = await encode(targetWidth, targetHeight, q);
        if (!b) continue;
        bestBlob = b;
        if (b.size <= maxBytes) break;
      }
    }

    if (!bestBlob) return file;
    const ext = bestBlob.type === 'image/jpeg' ? 'jpg' : 'webp';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'upload';
    return new File([bestBlob], `${baseName}.${ext}`, { type: bestBlob.type });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
