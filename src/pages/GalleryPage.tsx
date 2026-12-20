import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { PhotoLightbox } from '../components/PhotoLightbox';
import { QrShareModal } from '../components/QrShareModal';
import { ResilientImage } from '../components/ResilientImage';
import {
  ApiRequestError,
  BackendUnavailableError,
  cloudPhotoToGalleryPhoto,
  downloadAllPhotosAsZip,
  fetchGalleryPhotos,
  fetchPublicConfig,
  uploadSinglePhotoWithProgress,
  verifyGalleryAccess,
} from '../services/galleryService';
import { WEDDING_CONFIG } from '../config/weddingConfig';
import type { PublicSiteConfigResponse } from '../types/api';
import type { AppView, GalleryPhoto } from '../types/wedding';
import { getHavanaCountdown, type CountdownSnapshot } from '../utils/dateTime';
import { downloadPhoto } from '../utils/download';

interface GalleryPageProps {
  onNavigate: (view: AppView) => void;
}

type QueueItemStatus = 'pending' | 'uploading' | 'done' | 'error';

interface QueuedUploadItem {
  localId: string;
  file: File;
  previewUrl: string;
  status: QueueItemStatus;
  progress: number;
  errorMessage?: string;
  publishedImmediately?: boolean;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
const DANGEROUS_EXTENSIONS = new Set([
  'php', 'phtml', 'php5', 'phar', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx',
  'html', 'htm', 'xhtml', 'svg', 'svgz', 'xml', 'exe', 'dll', 'msi', 'scr',
  'bat', 'cmd', 'sh', 'bash', 'ps1', 'vbs', 'hta', 'jar', 'py', 'rb', 'pl',
  'asp', 'aspx', 'jsp', 'zip', 'rar', '7z', 'tar', 'gz', 'pdf', 'docm', 'xlsm',
  'apk', 'elf', 'bin', 'lnk',
]);
const HARD_MAX_FILE_SIZE_MB = 20;
const PAGE_SIZE = 24;

function hasValidImageFilename(filename: string): string | null {
  if (!filename || filename.includes('..') || /[\\/]/.test(filename)) {
    return 'nombre de archivo inválido.';
  }
  const parts = filename.toLowerCase().split('.');
  if (parts.length < 2) {
    return 'debe incluir extensión .jpg, .jpeg, .png o .webp.';
  }
  const ext = parts[parts.length - 1];
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return 'extensión no permitida (usa JPG, JPEG, PNG o WEBP).';
  }
  for (let i = 1; i < parts.length - 1; i += 1) {
    if (DANGEROUS_EXTENSIONS.has(parts[i])) {
      return 'nombre rechazado por contener una extensión ejecutable o de script.';
    }
  }
  return null;
}

function formatFileSizeMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function GalleryPage({ onNavigate }: GalleryPageProps) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Configuración y acceso en memoria (sin localStorage para tokens)
  const [configLoading, setConfigLoading] = useState(true);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [config, setConfig] = useState<PublicSiteConfigResponse | null>(null);

  const [galleryToken, setGalleryToken] = useState<string | undefined>(undefined);
  const [accessCode, setAccessCode] = useState('');
  const [verifyingAccess, setVerifyingAccess] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  // Listado de fotografías desde Google Apps Script + Google Drive
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [totalPhotos, setTotalPhotos] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [photosError, setPhotosError] = useState<string | null>(null);

  // Cola de subida múltiple con vista previa y progreso por archivo
  const [queue, setQueue] = useState<QueuedUploadItem[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [guestName, setGuestName] = useState('');
  const [caption, setCaption] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSummary, setUploadSummary] = useState<string | null>(null);

  // Descargas y modales
  const [activePhoto, setActivePhoto] = useState<GalleryPhoto | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipFeedback, setZipFeedback] = useState<string | null>(null);

  const queueRef = useRef<QueuedUploadItem[]>([]);
  queueRef.current = queue;

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Evitar indexación por buscadores cuando se visita la galería privada
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  // Detectar conexión a Internet en tiempo real (requerimiento estrictamente online)
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Liberar ObjectURLs al desmontar
  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    setBackendUnavailable(false);
    setConfigError(null);

    try {
      const data = await fetchPublicConfig();
      setConfig(data);
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      } else if (err instanceof ApiRequestError) {
        setConfigError(err.message);
      } else {
        setConfigError('No fue posible conectar con el servidor de la boda.');
      }
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOnline) {
      void loadConfig();
    } else {
      setConfigLoading(false);
    }
  }, [isOnline, loadConfig]);

  const unlockTargetIso = config?.galleryUnlockAt || WEDDING_CONFIG.galleryUnlockIsoHavana;
  const [unlockCountdown, setUnlockCountdown] = useState<CountdownSnapshot>(() =>
    getHavanaCountdown(WEDDING_CONFIG.galleryUnlockIsoHavana)
  );

  useEffect(() => {
    setUnlockCountdown(getHavanaCountdown(unlockTargetIso));
    const timer = window.setInterval(() => {
      setUnlockCountdown(getHavanaCountdown(unlockTargetIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [unlockTargetIso]);

  const isDateUnlocked = config
    ? config.galleryUnlockedByDate && unlockCountdown.isPast
    : unlockCountdown.isPast;

  // Si el reloj alcanza el día de la boda mientras la página está abierta y el servidor aún reportaba bloqueo, recargar config
  useEffect(() => {
    if (
      isOnline &&
      !configLoading &&
      config &&
      !config.galleryUnlockedByDate &&
      unlockCountdown.isPast
    ) {
      void loadConfig();
    }
  }, [isOnline, configLoading, config, unlockCountdown.isPast, loadConfig]);

  const isUnlocked = useMemo(() => {
    if (!config || !isDateUnlocked) return false;
    if (!config.galleryAccessEnabled) return true;
    return Boolean(galleryToken);
  }, [config, galleryToken, isDateUnlocked]);

  const loadGalleryPage = useCallback(
    async (offset: number, append: boolean) => {
      if (!isOnline || !isUnlocked) return;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingPhotos(true);
      }
      setPhotosError(null);

      try {
        const res = await fetchGalleryPhotos({
          token: galleryToken,
          limit: PAGE_SIZE,
          offset,
        });
        setTotalPhotos(res.total);
        setHasMore(res.hasMore);
        setPhotos((prev) => {
          if (!append) return res.photos;
          const existingIds = new Set(prev.map((p) => p.id));
          const merged = [...prev];
          for (const item of res.photos) {
            if (!existingIds.has(item.id)) merged.push(item);
          }
          return merged;
        });
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          setGalleryToken(undefined);
          setAccessError('Tu sesión de acceso ha expirado. Ingresa nuevamente el código privado.');
        } else if (err instanceof BackendUnavailableError) {
          setBackendUnavailable(true);
        } else if (err instanceof Error) {
          setPhotosError(err.message);
        } else {
          setPhotosError('No pudimos cargar las fotografías en este momento.');
        }
      } finally {
        setLoadingPhotos(false);
        setLoadingMore(false);
      }
    },
    [galleryToken, isOnline, isUnlocked]
  );

  useEffect(() => {
    if (isUnlocked && isOnline && !backendUnavailable) {
      void loadGalleryPage(0, false);
    }
  }, [isUnlocked, isOnline, backendUnavailable, loadGalleryPage]);

  const handleVerifyAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setAccessError('Necesitas conexión a Internet para verificar el código.');
      return;
    }
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setAccessError('Ingresa el código de acceso privado.');
      return;
    }

    setVerifyingAccess(true);
    setAccessError(null);
    try {
      const res = await verifyGalleryAccess(trimmed);
      setGalleryToken(res.galleryToken);
      setAccessCode('');
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      } else if (err instanceof ApiRequestError) {
        setAccessError(err.message);
      } else {
        setAccessError('No se pudo verificar el código. Inténtalo de nuevo.');
      }
    } finally {
      setVerifyingAccess(false);
    }
  };

  const maxFileSizeMb = Math.max(1, Math.min(HARD_MAX_FILE_SIZE_MB, config?.maxFileSizeMb ?? HARD_MAX_FILE_SIZE_MB));
  const maxFilesPerUpload = config?.maxFilesPerUpload ?? 10;

  const enqueueFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const errors: string[] = [];
    const maxBytes = maxFileSizeMb * 1024 * 1024;
    const activePendingCount = queue.filter((q) => q.status === 'pending' || q.status === 'uploading').length;
    let remainingSlots = Math.max(0, maxFilesPerUpload - activePendingCount);

    const added: QueuedUploadItem[] = [];

    for (const file of incoming) {
      if (remainingSlots <= 0) {
        errors.push(`Se alcanzó el máximo de ${maxFilesPerUpload} fotografías por lote.`);
        break;
      }

      const filenameError = hasValidImageFilename(file.name);
      if (filenameError) {
        errors.push(`${file.name}: ${filenameError}`);
        continue;
      }

      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        errors.push(`${file.name}: formato no compatible (usa JPG, PNG o WEBP).`);
        continue;
      }

      if (file.size === 0) {
        errors.push(`${file.name}: el archivo está vacío.`);
        continue;
      }

      if (file.size > maxBytes) {
        errors.push(`${file.name}: supera el límite de ${maxFileSizeMb} MB.`);
        continue;
      }

      const duplicate = queue.some(
        (existing) =>
          existing.file.name === file.name &&
          existing.file.size === file.size &&
          existing.status !== 'done'
      );
      if (duplicate) {
        errors.push(`${file.name}: ya está seleccionado en la cola.`);
        continue;
      }

      added.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'pending',
        progress: 0,
      });
      remainingSlots -= 1;
    }

    setValidationErrors(errors);
    if (added.length > 0) {
      setUploadSummary(null);
      setQueue((prev) => [...prev, ...added]);
    }
  };

  const removeQueueItem = (localId: string) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const clearCompletedFromQueue = () => {
    setQueue((prev) => {
      const remaining: QueuedUploadItem[] = [];
      for (const item of prev) {
        if (item.status === 'done') {
          URL.revokeObjectURL(item.previewUrl);
        } else {
          remaining.push(item);
        }
      }
      return remaining;
    });
  };

  const handleStartUpload = async () => {
    if (!isOnline || !isUnlocked || isUploading) return;
    const targets = queue.filter((item) => item.status === 'pending' || item.status === 'error');
    if (targets.length === 0) return;

    setIsUploading(true);
    setUploadSummary(null);
    setValidationErrors([]);

    let successCount = 0;
    let pendingModerationCount = 0;
    let errorCount = 0;
    const newlyPublished: GalleryPhoto[] = [];

    for (const item of targets) {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: 'uploading', progress: 0, errorMessage: undefined }
            : q
        )
      );

      try {
        const result = await uploadSinglePhotoWithProgress({
          file: item.file,
          guestName,
          caption,
          token: galleryToken,
          onProgress: (percent) => {
            setQueue((prev) =>
              prev.map((q) => (q.localId === item.localId ? { ...q, progress: percent } : q))
            );
          },
        });

        const uploadedRecord = result.uploaded[0];
        if (!uploadedRecord) {
          const reason = result.rejected[0]?.reason || 'El servidor no pudo procesar el archivo.';
          errorCount += 1;
          setQueue((prev) =>
            prev.map((q) =>
              q.localId === item.localId ? { ...q, status: 'error', errorMessage: reason } : q
            )
          );
          continue;
        }

        successCount += 1;
        const isApproved = uploadedRecord.status === 'approved';
        if (isApproved) {
          newlyPublished.push(cloudPhotoToGalleryPhoto(uploadedRecord));
        } else {
          pendingModerationCount += 1;
        }

        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? {
                  ...q,
                  status: 'done',
                  progress: 100,
                  publishedImmediately: isApproved,
                }
              : q
          )
        );
      } catch (err) {
        errorCount += 1;
        if (err instanceof ApiRequestError && err.status === 401) {
          setGalleryToken(undefined);
          setAccessError('Tu sesión ha expirado. Ingresa el código nuevamente para continuar.');
          setQueue((prev) =>
            prev.map((q) =>
              q.localId === item.localId
                ? { ...q, status: 'error', errorMessage: 'Sesión expirada.' }
                : q
            )
          );
          break;
        }
        const message =
          err instanceof Error ? err.message : 'Error inesperado al subir la fotografía.';
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId ? { ...q, status: 'error', errorMessage: message } : q
          )
        );
      }
    }

    if (newlyPublished.length > 0) {
      setPhotos((prev) => [...newlyPublished, ...prev]);
      setTotalPhotos((prev) => prev + newlyPublished.length);
    }

    const parts: string[] = [];
    if (successCount > 0) {
      parts.push(
        `${successCount} fotografía${successCount === 1 ? '' : 's'} subida${
          successCount === 1 ? '' : 's'
        } correctamente.`
      );
    }
    if (pendingModerationCount > 0) {
      parts.push(
        `${pendingModerationCount} pendiente${
          pendingModerationCount === 1 ? '' : 's'
        } de revisión por los novios antes de publicarse.`
      );
    }
    if (errorCount > 0) {
      parts.push(`${errorCount} con error (puedes reintentarlas).`);
    }
    if (parts.length > 0) {
      setUploadSummary(parts.join(' '));
    }

    setIsUploading(false);
  };

  const handleDownloadAllZip = async () => {
    if (!isOnline || photos.length === 0 || zipProgress) return;
    setZipFeedback(null);
    setZipProgress({ done: 0, total: photos.length });
    try {
      const { includedCount, failedCount } = await downloadAllPhotosAsZip(
        photos,
        galleryToken,
        (done, total) => setZipProgress({ done, total })
      );
      if (failedCount > 0) {
        setZipFeedback(
          `ZIP generado con ${includedCount} fotografía(s). ${failedCount} no pudieron incluirse.`
        );
      } else {
        setZipFeedback(`Archivo ZIP descargado con ${includedCount} fotografía(s).`);
      }
    } catch (err) {
      setZipFeedback(
        err instanceof Error ? err.message : 'No se pudo generar el archivo ZIP.'
      );
    } finally {
      setZipProgress(null);
    }
  };

  const pendingOrFailedCount = queue.filter(
    (item) => item.status === 'pending' || item.status === 'error'
  ).length;
  const hasCompletedInQueue = queue.some((item) => item.status === 'done');

  return (
    <div className="min-h-screen w-full bg-light-surface flex flex-col">
      <header className="sticky top-0 z-40 bg-light-surface/95 backdrop-blur-xs border-b border-light-secondary-container">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-lg py-3 md:py-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('invitation')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" className="w-4 h-4" />
            <span>Volver a la invitación</span>
          </button>

          <span className="font-display text-display-md-mobile md:text-display-md text-light-primary leading-none whitespace-nowrap">
            Alison &amp; Luis
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-page-margin md:px-gutter-lg py-8 md:py-12 flex flex-col gap-gutter-lg">
        <section className="text-center flex flex-col items-center gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-gold-text uppercase tracking-widest">
            Álbum de invitados
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary">
            Nuestros recuerdos
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-xl text-pretty">
            Comparte y descarga las fotografías capturadas durante nuestra boda. Todas las fotos se guardan en tiempo real con conexión a Internet.
          </p>
        </section>

        {/* Bloqueo automático hasta el día de la boda (23 de diciembre de 2026) */}
        {!configLoading && !isDateUnlocked && (
          <section className="max-w-xl w-full mx-auto rounded-xl bg-light-surface-container-low border border-dorado/50 p-gutter-lg md:p-gutter-xl shadow-xs flex flex-col items-center text-center gap-gutter-md">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
              <AppIcon name="lock" className="w-6 h-6" />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                Disponible el día de la boda
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-title-lg text-light-primary">
                La galería de fotos aún no está disponible
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                El álbum colaborativo se desbloqueará automáticamente el{' '}
                <strong className="font-semibold text-light-primary">
                  miércoles 23 de diciembre de 2026
                </strong>{' '}
                (hora de La Habana) para que todos los invitados puedan subir y compartir sus recuerdos.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-gutter-sm w-full pt-1">
              {[
                { value: unlockCountdown.days, label: 'Días', highlight: false },
                { value: unlockCountdown.hours, label: 'Horas', highlight: false },
                { value: unlockCountdown.minutes, label: 'Minutos', highlight: false },
                { value: unlockCountdown.seconds, label: 'Segundos', highlight: true },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg bg-light-surface border border-dorado/40 py-3 px-1 flex flex-col items-center justify-center shadow-2xs"
                >
                  <span
                    className={`font-headline text-headline-md tabular-nums leading-none ${
                      item.highlight ? 'text-gold-text' : 'text-light-primary'
                    }`}
                  >
                    {item.value}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant mt-1">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('invitation')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer"
              >
                <AppIcon name="arrow_back" className="w-4 h-4" />
                <span>Volver a la invitación</span>
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 font-label text-label-md hover:bg-light-secondary transition-colors cursor-pointer"
              >
                <AppIcon name="qr_code_2" className="w-4 h-4" />
                <span>Ver código QR</span>
              </button>
            </div>
          </section>
        )}

        {/* Estado sin conexión */}
        {isDateUnlocked && !isOnline && (
          <section
            role="alert"
            className="rounded-xl bg-light-error-container/40 border border-light-error/30 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm"
          >
            <div className="w-12 h-12 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center">
              <AppIcon name="wifi_off" className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-title-lg text-light-error">Sin conexión a Internet</h2>
            <p className="font-body text-body-sm text-light-on-surface max-w-md">
              La galería colaborativa funciona exclusivamente en línea. Conéctate a Internet para ver las fotografías o subir nuevos recuerdos.
            </p>
          </section>
        )}

        {/* Cargando configuración inicial */}
        {isOnline && configLoading && (
          <section
            aria-label="Preparando galería"
            className="rounded-xl bg-light-surface-container-low border border-light-secondary-container p-gutter-xl flex flex-col items-center gap-gutter-sm text-center"
          >
            <div className="w-10 h-10 rounded-full border-2 border-light-primary border-t-transparent animate-spin" />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Conectando con el álbum privado de la boda…
            </p>
          </section>
        )}

        {/* Google Apps Script no conectado en esta vista previa */}
        {isDateUnlocked && isOnline && !configLoading && backendUnavailable && (
          <section className="rounded-xl bg-light-surface-container-low border border-dorado/50 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
              <AppIcon name="cloud_off" className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-title-lg text-light-primary">
              Google Drive / Apps Script no conectado en esta vista
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant max-w-lg text-pretty">
              Esta galería almacena las fotografías directamente en tu Google Drive mediante Google Apps Script. Configura la URL del Web App (`VITE_APPS_SCRIPT_URL`) para desbloquear el álbum, subir fotos y descargar el ZIP completo.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void loadConfig()}
                className="px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer"
              >
                Reintentar conexión
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="px-5 py-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 font-label text-label-md hover:bg-light-secondary transition-colors cursor-pointer"
              >
                Ver enlace y código QR
              </button>
            </div>
          </section>
        )}

        {/* Error general al cargar configuración */}
        {isDateUnlocked && isOnline && !configLoading && !backendUnavailable && configError && (
          <section
            role="alert"
            className="rounded-xl bg-light-error-container/40 border border-light-error/30 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm"
          >
            <h2 className="font-headline text-title-lg text-light-error">No pudimos abrir la galería</h2>
            <p className="font-body text-body-sm text-light-on-surface">{configError}</p>
            <button
              type="button"
              onClick={() => void loadConfig()}
              className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reintentar
            </button>
          </section>
        )}

        {/* Puerta de acceso privado (sin registro de usuario) */}
        {isDateUnlocked && isOnline && !configLoading && !backendUnavailable && config && !isUnlocked && (
          <section className="max-w-md w-full mx-auto rounded-xl bg-light-surface-container-low border border-dorado/50 p-gutter-lg md:p-gutter-xl shadow-xs flex flex-col items-center text-center gap-gutter-md">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
              <AppIcon name="lock" className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-lg text-light-primary">
                Galería privada de invitados
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No necesitas crear una cuenta. Introduce el código privado compartido en la boda para ver y subir fotografías.
              </p>
            </div>

            <form onSubmit={handleVerifyAccess} className="w-full flex flex-col gap-gutter-sm">
              <label htmlFor="gallery-access-code" className="sr-only">
                Código de acceso privado
              </label>
              <input
                id="gallery-access-code"
                type="password"
                autoComplete="off"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="Código de acceso de la boda"
                className="w-full px-4 py-3 rounded-full bg-light-surface border border-light-outline text-light-on-surface font-body text-body-md text-center focus:outline-none focus:border-light-primary"
              />

              {accessError && (
                <p role="alert" className="font-body text-body-sm text-light-error">
                  {accessError}
                </p>
              )}

              <button
                type="submit"
                disabled={verifyingAccess}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
              >
                <AppIcon name="lock_open" className="w-[18px] h-[18px]" />
                <span>{verifyingAccess ? 'Verificando…' : 'Entrar al álbum'}</span>
              </button>
            </form>
          </section>
        )}

        {/* Galería colaborativa desbloqueada */}
        {isDateUnlocked && isOnline && !configLoading && !backendUnavailable && config && isUnlocked && (
          <>
            {/* Zona de selección múltiple y subida hacia Google Drive */}
            <section
              aria-label="Subir fotografías"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) {
                  enqueueFiles(e.dataTransfer.files);
                }
              }}
              className={`rounded-xl border-2 border-dashed p-gutter-lg transition-colors flex flex-col gap-gutter-md ${
                isDragging
                  ? 'border-light-primary bg-light-secondary-container/60'
                  : 'border-light-primary/40 bg-light-surface-container-low'
              }`}
            >
              <div className="flex flex-col items-center text-center gap-gutter-sm">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={isUploading}
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files) {
                      enqueueFiles(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                >
                  <AppIcon name="add_photo_alternate" className="w-[18px] h-[18px]" />
                  <span className="font-label text-label-lg whitespace-nowrap">
                    Seleccionar fotografías
                  </span>
                </button>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Puedes elegir varias fotos o arrastrarlas aquí (JPG, PNG o WEBP · hasta {maxFileSizeMb} MB por foto · máx. {maxFilesPerUpload} por envío).
                </p>
              </div>

              {validationErrors.length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg bg-light-error-container/50 border border-light-error/30 p-3 flex flex-col gap-1"
                >
                  {validationErrors.map((err, idx) => (
                    <p key={idx} className="font-body text-body-sm text-light-error">
                      • {err}
                    </p>
                  ))}
                </div>
              )}

              {/* Previsualización y cola de subida */}
              {queue.length > 0 && (
                <div className="flex flex-col gap-gutter-md pt-2 border-t border-light-outline-variant">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="guest-name" className="font-label text-label-sm text-light-primary">
                        Tu nombre (opcional)
                      </label>
                      <input
                        id="guest-name"
                        type="text"
                        maxLength={60}
                        disabled={isUploading}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Ej. Familia Pérez"
                        className="px-3.5 py-2 rounded-lg bg-light-surface border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="photo-caption" className="font-label text-label-sm text-light-primary">
                        Momento o mensaje (opcional)
                      </label>
                      <input
                        id="photo-caption"
                        type="text"
                        maxLength={160}
                        disabled={isUploading}
                        value={caption}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder="Ej. Brindis en la recepción"
                        className="px-3.5 py-2 rounded-lg bg-light-surface border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-gutter-sm">
                    {queue.map((item) => (
                      <div
                        key={item.localId}
                        className="rounded-lg bg-light-surface border border-light-outline-variant overflow-hidden flex flex-col"
                      >
                        <div className="relative aspect-square bg-light-surface-container">
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="w-full h-full object-cover"
                          />
                          {item.status !== 'uploading' && (
                            <button
                              type="button"
                              onClick={() => removeQueueItem(item.localId)}
                              aria-label={`Quitar ${item.file.name}`}
                              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-negro-suave/70 text-white flex items-center justify-center hover:bg-negro-suave transition-colors cursor-pointer"
                            >
                              <AppIcon name="close" className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <div className="p-2 flex flex-col gap-1">
                          <p className="font-label text-label-sm text-light-on-surface truncate">
                            {item.file.name}
                          </p>
                          <div className="flex items-center justify-between gap-1 text-xs">
                            <span className="font-body text-light-on-surface-variant">
                              {formatFileSizeMb(item.file.size)}
                            </span>
                            <span
                              className={`font-label ${
                                item.status === 'done'
                                  ? 'text-light-primary'
                                  : item.status === 'error'
                                  ? 'text-light-error'
                                  : 'text-light-on-surface-variant'
                              }`}
                            >
                              {item.status === 'pending' && 'Lista'}
                              {item.status === 'uploading' && `${item.progress}%`}
                              {item.status === 'done' && 'Subida'}
                              {item.status === 'error' && 'Error'}
                            </span>
                          </div>
                          {(item.status === 'uploading' || item.status === 'done') && (
                            <div className="w-full h-1.5 rounded-full bg-light-secondary-container overflow-hidden">
                              <div
                                className="h-full bg-light-primary transition-all duration-200"
                                style={{ width: `${item.progress}%` }}
                              />
                            </div>
                          )}
                          {item.errorMessage && (
                            <p className="font-body text-xs text-light-error leading-tight">
                              {item.errorMessage}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {hasCompletedInQueue && !isUploading && (
                        <button
                          type="button"
                          onClick={clearCompletedFromQueue}
                          className="px-4 py-2 rounded-full bg-light-surface text-light-primary border border-light-outline-variant font-label text-label-sm hover:bg-light-secondary-container transition-colors cursor-pointer"
                        >
                          Limpiar subidas completadas
                        </button>
                      )}
                    </div>

                    {pendingOrFailedCount > 0 && (
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => void handleStartUpload()}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                      >
                        <AppIcon name="cloud_upload" className="w-[18px] h-[18px]" />
                        <span>
                          {isUploading
                            ? 'Subiendo fotografías…'
                            : `Subir ${pendingOrFailedCount} fotografía${
                                pendingOrFailedCount === 1 ? '' : 's'
                              }`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {uploadSummary && (
                <p
                  role="status"
                  className="font-body text-body-sm text-light-primary text-center bg-light-secondary-container/60 rounded-lg px-4 py-2.5"
                >
                  {uploadSummary}
                </p>
              )}
            </section>

            {/* Barra de acciones del álbum */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-light-secondary-container">
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-title-lg text-light-primary">
                  Fotografías compartidas
                </h2>
                {!loadingPhotos && (
                  <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-primary font-label text-label-sm">
                    {totalPhotos}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadGalleryPage(0, false)}
                  disabled={loadingPhotos}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <AppIcon name="refresh" className="w-4 h-4" />
                  <span>Actualizar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors cursor-pointer"
                >
                  <AppIcon name="qr_code_2" className="w-4 h-4" />
                  <span>Compartir QR</span>
                </button>

                {photos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadAllZip()}
                    disabled={Boolean(zipProgress)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 font-label text-label-md hover:bg-light-secondary transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <AppIcon name="folder_zip" className="w-4 h-4" />
                    <span>
                      {zipProgress
                        ? `Empaquetando ${zipProgress.done}/${zipProgress.total}…`
                        : 'Descargar todas (.zip)'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {zipFeedback && (
              <p role="status" className="font-body text-body-sm text-light-primary text-center">
                {zipFeedback}
              </p>
            )}

            {/* Estado: Cargando */}
            {loadingPhotos && (
              <div
                aria-label="Cargando fotografías"
                className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm md:gap-gutter-md"
              >
                <div className="h-44 rounded-md bg-light-secondary-container/70 animate-pulse" />
                <div className="h-36 rounded-md bg-light-secondary-container/70 animate-pulse" />
                <div className="h-44 rounded-md bg-light-secondary-container/70 animate-pulse hidden md:block" />
                <div className="h-36 rounded-md bg-light-secondary-container/70 animate-pulse" />
                <div className="h-44 rounded-md bg-light-secondary-container/70 animate-pulse" />
                <div className="h-36 rounded-md bg-light-secondary-container/70 animate-pulse hidden md:block" />
              </div>
            )}

            {/* Estado: Error al cargar galería */}
            {!loadingPhotos && photosError && (
              <div
                role="alert"
                className="rounded-xl bg-light-error-container/40 border border-light-error/30 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm"
              >
                <div className="w-12 h-12 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center">
                  <AppIcon name="error_outline" className="w-6 h-6" />
                </div>
                <h3 className="font-headline text-title-lg text-light-error">
                  No pudimos cargar las fotos
                </h3>
                <p className="font-body text-body-sm text-light-on-surface">{photosError}</p>
                <button
                  type="button"
                  onClick={() => void loadGalleryPage(0, false)}
                  className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Reintentar
                </button>
              </div>
            )}

            {/* Estado: Vacío */}
            {!loadingPhotos && !photosError && photos.length === 0 && (
              <div className="rounded-xl bg-light-surface-container-low border border-dorado/40 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
                  <AppIcon name="photo_library" className="w-6 h-6" />
                </div>
                <h3 className="font-headline text-title-lg text-light-primary">
                  Aún no hay recuerdos publicados
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant max-w-md">
                  Sé la primera persona en compartir una fotografía especial de este día usando el botón superior.
                </p>
              </div>
            )}

            {/* Galería Masonry progresiva */}
            {!loadingPhotos && !photosError && photos.length > 0 && (
              <>
                <div className="columns-2 md:columns-3 gap-gutter-sm md:gap-gutter-md space-y-gutter-sm md:space-y-gutter-md">
                  {photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="group relative break-inside-avoid rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container-low"
                    >
                      <button
                        type="button"
                        onClick={() => setActivePhoto(photo)}
                        className="block w-full focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
                      >
                        <ResilientImage
                          src={photo.src}
                          alt={photo.alt}
                          fallbackLabel={photo.title}
                          loading="lazy"
                          className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </button>

                      <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-light-surface/95 border-t border-light-outline-variant/60">
                        <div className="min-w-0 text-left">
                          <p className="font-label text-label-sm text-light-primary truncate">
                            {photo.title}
                          </p>
                          <p className="font-body text-xs text-light-on-surface-variant truncate">
                            {photo.author}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadPhoto(
                              photo.downloadUrl || photo.src,
                              photo.title,
                              photo.originalFilename,
                              galleryToken
                            )
                          }
                          aria-label={`Descargar ${photo.title}`}
                          className="shrink-0 w-8 h-8 rounded-full bg-light-surface-container text-light-primary flex items-center justify-center hover:bg-light-secondary-container transition-colors cursor-pointer"
                        >
                          <AppIcon name="download" className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {hasMore && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void loadGalleryPage(photos.length, true)}
                      className="px-6 py-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 font-label text-label-md hover:bg-light-secondary transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {loadingMore ? 'Cargando más recuerdos…' : 'Cargar más recuerdos'}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      <PhotoLightbox
        photo={activePhoto}
        photos={photos}
        authToken={galleryToken}
        onSelectPhoto={setActivePhoto}
        onClose={() => setActivePhoto(null)}
      />

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        showOpenGalleryButton={false}
      />
    </div>
  );
}
