import { zipSync } from 'fflate';
import type {
  ApiErrorResponse,
  CloudPhotoRecord,
  GalleryListResponse,
  GalleryUploadResponse,
  GalleryVerifyResponse,
  PublicSiteConfigResponse,
} from '../types/api';
import type { GalleryPhoto } from '../types/wedding';

interface GasEnvelope<T> {
  status: number;
  body: T | ApiErrorResponse;
}

interface DriveMediaJson {
  id: string;
  mimeType: string;
  originalFilename: string;
  base64: string;
}

const CLIENT_SESSION_KEY = 'boda_alison_luis_client_session';

function getOrCreateClientSessionId(): string {
  if (typeof window === 'undefined') return 'ssr';
  const win = window as Window & { __bodaClientSessionId?: string };
  if (!win.__bodaClientSessionId) {
    const existing = win.name && win.name.startsWith(CLIENT_SESSION_KEY + ':')
      ? win.name.slice(CLIENT_SESSION_KEY.length + 1)
      : '';
    if (existing) {
      win.__bodaClientSessionId = existing;
    } else {
      const randomPart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      win.__bodaClientSessionId = randomPart;
      try {
        win.name = `${CLIENT_SESSION_KEY}:${randomPart}`;
      } catch {
        // Ignorar si window.name es de solo lectura
      }
    }
  }
  return win.__bodaClientSessionId;
}

export function getAppsScriptUrl(): string {
  const raw = import.meta.env.VITE_APPS_SCRIPT_URL;
  if (!raw || typeof raw !== 'string') return '';
  const url = raw.trim().replace(/[;,\s]+$/, '').replace(/\/+$/, '');
  return /\/exec$/i.test(url) ? url : `${url}/exec`;
}

export function isDriveMediaUrl(url: string): boolean {
  return (
    url.includes('action=gallery_media') ||
    url.includes('action=admin_media') ||
    url.startsWith('?action=')
  );
}

export function resolveApiUrl(pathOrQuery: string): string {
  if (!pathOrQuery) return '';
  if (/^https?:\/\//i.test(pathOrQuery) || pathOrQuery.startsWith('blob:') || pathOrQuery.startsWith('data:')) {
    return pathOrQuery;
  }
  const base = getAppsScriptUrl();
  if (!base) return pathOrQuery;
  const normalizedQuery = pathOrQuery.startsWith('?')
    ? pathOrQuery
    : pathOrQuery.startsWith('/')
    ? `?action=${encodeURIComponent(pathOrQuery.slice(1))}`
    : `?${pathOrQuery}`;
  const separator = base.includes('?') ? '&' : '';
  return separator ? `${base}${separator}${normalizedQuery.replace(/^\?/, '')}` : `${base}${normalizedQuery}`;
}

export class BackendUnavailableError extends Error {
  constructor(
    message = 'El servicio de Google Apps Script y Google Drive aún no está conectado en este entorno.'
  ) {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

function assertAppsScriptConfigured(): string {
  const url = getAppsScriptUrl();
  if (!url) {
    throw new BackendUnavailableError();
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new BackendUnavailableError();
  }
  if (parsed.protocol !== 'https:') {
    throw new BackendUnavailableError();
  }
  return url;
}

export function parseAppsScriptEnvelope<T>(raw: unknown): T {
  if (raw && typeof raw === 'object' && 'status' in raw && 'body' in raw) {
    const env = raw as GasEnvelope<T>;
    if (env.status >= 400) {
      const err = env.body as ApiErrorResponse & Partial<GalleryUploadResponse>;
      if (err?.rejected && err.rejected.length > 0) {
        throw new ApiRequestError(err.rejected[0].reason, env.status, err.code);
      }
      throw new ApiRequestError(
        err?.error || 'Ocurrió un error al comunicarse con Google Apps Script.',
        env.status,
        err?.code
      );
    }
    return env.body as T;
  }
  return raw as T;
}

export async function gasGet<T>(
  action: string,
  params: Record<string, string | number | undefined> = {}
): Promise<T> {
  const base = assertAppsScriptConfigured();
  const url = new URL(base);
  url.searchParams.set('action', action);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), { method: 'GET' });
  } catch {
    throw new BackendUnavailableError();
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new BackendUnavailableError();
  }

  if (!response.ok) {
    const err = parsed as ApiErrorResponse;
    throw new ApiRequestError(
      err?.error || 'Ocurrió un error al comunicarse con Google Apps Script.',
      response.status,
      err?.code
    );
  }

  return parseAppsScriptEnvelope<T>(parsed);
}

export async function gasPost<T>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  const base = assertAppsScriptConfigured();

  let response: Response;
  try {
    // Solicitud simple CORS (text/plain) compatible con Google Apps Script sin preflight OPTIONS
    response = await fetch(base, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        sessionId: getOrCreateClientSessionId(),
        ...payload,
      }),
    });
  } catch {
    throw new BackendUnavailableError();
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new BackendUnavailableError();
  }

  if (!response.ok) {
    const err = parsed as ApiErrorResponse;
    throw new ApiRequestError(
      err?.error || 'Ocurrió un error al comunicarse con Google Apps Script.',
      response.status,
      err?.code
    );
  }

  return parseAppsScriptEnvelope<T>(parsed);
}

const driveBlobCache = new Map<string, Promise<Blob>>();

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'image/jpeg' });
}

export function fetchDriveMediaBlob(mediaUrl: string, token?: string): Promise<Blob> {
  const fullUrl = resolveApiUrl(mediaUrl);
  const urlObj = new URL(fullUrl);
  if (token && !urlObj.searchParams.has('token')) {
    urlObj.searchParams.set('token', token);
  }
  const cacheKey = urlObj.toString();

  const cached = driveBlobCache.get(cacheKey);
  if (cached) return cached;

  const task = (async () => {
    assertAppsScriptConfigured();
    let res: Response;
    try {
      res = await fetch(cacheKey, { method: 'GET' });
    } catch {
      driveBlobCache.delete(cacheKey);
      throw new BackendUnavailableError();
    }

    let parsed: unknown;
    try {
      parsed = await res.json();
    } catch {
      driveBlobCache.delete(cacheKey);
      throw new BackendUnavailableError();
    }

    try {
      const media = parseAppsScriptEnvelope<DriveMediaJson>(parsed);
      if (!media?.base64) {
        throw new Error('Imagen vacía recibida desde Google Drive.');
      }
      return base64ToBlob(media.base64, media.mimeType);
    } catch (err) {
      driveBlobCache.delete(cacheKey);
      throw err;
    }
  })();

  driveBlobCache.set(cacheKey, task);
  return task;
}

export function cloudPhotoToGalleryPhoto(record: CloudPhotoRecord): GalleryPhoto {
  const title = record.caption?.trim() || record.originalFilename || 'Recuerdo de boda';
  const author = record.guestName?.trim() || 'Invitado';
  return {
    id: record.id,
    src: resolveApiUrl(record.url),
    downloadUrl: resolveApiUrl(record.downloadUrl),
    originalFilename: record.originalFilename,
    title,
    alt: `${title} — compartida por ${author}`,
    author,
    createdAt: record.createdAt,
  };
}

export function fetchPublicConfig(): Promise<PublicSiteConfigResponse> {
  return gasGet<PublicSiteConfigResponse>('public_config');
}

export function verifyGalleryAccess(accessCode: string): Promise<GalleryVerifyResponse> {
  return gasPost<GalleryVerifyResponse>('gallery_verify', { accessCode });
}

export async function fetchGalleryPhotos(options: {
  token?: string;
  limit?: number;
  offset?: number;
}): Promise<{ photos: GalleryPhoto[]; total: number; hasMore: boolean }> {
  const data = await gasGet<GalleryListResponse>('gallery_photos', {
    limit: options.limit ?? 24,
    offset: options.offset ?? 0,
    token: options.token,
  });
  return {
    photos: data.photos.map(cloudPhotoToGalleryPhoto),
    total: data.total,
    hasMore: data.hasMore,
  };
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('No se pudo leer la imagen seleccionada.'));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadSinglePhotoWithProgress(params: {
  file: File;
  guestName: string;
  caption: string;
  token?: string;
  onProgress: (percent: number) => void;
}): Promise<GalleryUploadResponse> {
  const baseUrl = assertAppsScriptConfigured();
  params.onProgress(5);
  const base64Data = await readFileAsBase64(params.file);
  params.onProgress(20);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', baseUrl);
    xhr.setRequestHeader('Content-Type', 'text/plain;charset=utf-8');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(96, 20 + Math.round((event.loaded / event.total) * 76));
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText);
        const data = parseAppsScriptEnvelope<GalleryUploadResponse>(parsed);
        params.onProgress(100);
        resolve(data);
      } catch (err) {
        if (err instanceof ApiRequestError) {
          reject(err);
        } else {
          reject(new BackendUnavailableError());
        }
      }
    };

    xhr.onerror = () => {
      reject(new BackendUnavailableError('Error de conexión al intentar subir la fotografía a Google Drive.'));
    };

    xhr.onabort = () => {
      reject(new ApiRequestError('La subida fue cancelada.', 0, 'ABORTED'));
    };

    xhr.send(
      JSON.stringify({
        action: 'gallery_upload',
        sessionId: getOrCreateClientSessionId(),
        token: params.token || '',
        guestName: params.guestName.trim() || 'Invitado',
        caption: params.caption.trim(),
        filename: params.file.name,
        mimeType: params.file.type,
        base64Data,
      })
    );
  });
}

function getZipEntryFilename(photo: GalleryPhoto, index: number, usedNames: Set<string>): string {
  const baseRaw = (photo.originalFilename || photo.title || `foto-${index + 1}`)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const hasExt = /\.(jpe?g|png|webp)$/i.test(baseRaw);
  const candidateBase = hasExt ? baseRaw : `${baseRaw || `foto-${index + 1}`}.jpg`;

  let candidate = candidateBase;
  let counter = 1;
  while (usedNames.has(candidate.toLowerCase())) {
    const dotIdx = candidateBase.lastIndexOf('.');
    const stem = dotIdx > 0 ? candidateBase.slice(0, dotIdx) : candidateBase;
    const ext = dotIdx > 0 ? candidateBase.slice(dotIdx) : '.jpg';
    candidate = `${stem}-${counter}${ext}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

export async function downloadAllPhotosAsZip(
  photos: GalleryPhoto[],
  token?: string,
  onProgress?: (completed: number, total: number) => void
): Promise<{ includedCount: number; failedCount: number }> {
  if (photos.length === 0) {
    return { includedCount: 0, failedCount: 0 };
  }

  const filesMap: Record<string, Uint8Array> = {};
  const usedNames = new Set<string>();
  let includedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < photos.length; i += 1) {
    const photo = photos[i];
    const targetUrl = photo.downloadUrl || photo.src;
    try {
      let bytes: Uint8Array;
      if (isDriveMediaUrl(targetUrl)) {
        const blob = await fetchDriveMediaBlob(targetUrl, token);
        bytes = new Uint8Array(await blob.arrayBuffer());
      } else {
        const res = await fetch(targetUrl);
        if (!res.ok) throw new Error('Error descargando imagen');
        bytes = new Uint8Array(await res.arrayBuffer());
      }
      const name = getZipEntryFilename(photo, i, usedNames);
      filesMap[name] = bytes;
      includedCount += 1;
    } catch {
      failedCount += 1;
    }
    onProgress?.(i + 1, photos.length);
  }

  if (includedCount === 0) {
    throw new Error('No fue posible descargar las fotografías desde Google Drive para crear el ZIP.');
  }

  const zipped = zipSync(filesMap, { level: 0 });
  const zipBuffer = zipped.buffer.slice(
    zipped.byteOffset,
    zipped.byteOffset + zipped.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([zipBuffer], { type: 'application/zip' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'boda-alison-y-luis-recuerdos.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

  return { includedCount, failedCount };
}
