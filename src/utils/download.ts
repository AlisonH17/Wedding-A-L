import { fetchDriveMediaBlob, isDriveMediaUrl } from '../services/galleryService';

export async function downloadPhoto(
  src: string,
  title: string,
  originalFilename?: string,
  authToken?: string
): Promise<void> {
  const safeOriginal = originalFilename
    ?.trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const safeSlug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'recuerdo';

  const filename =
    safeOriginal && /\.(jpe?g|png|webp)$/i.test(safeOriginal)
      ? safeOriginal
      : `alison-luis-${safeSlug}.jpg`;

  try {
    if (src.startsWith('data:')) {
      const a = document.createElement('a');
      a.href = src;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    if (isDriveMediaUrl(src)) {
      const blob = await fetchDriveMediaBlob(src, authToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const response = await fetch(src);
    if (response.ok) {
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
  } catch {
    // Fallback al enlace directo si CORS o red impide fetch
  }

  const a = document.createElement('a');
  a.href = src;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
