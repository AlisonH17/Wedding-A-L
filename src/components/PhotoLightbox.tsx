import { useEffect, useState } from 'react';
import type { GalleryPhoto } from '../types/wedding';
import { downloadPhoto } from '../utils/download';
import { AppIcon } from './AppIcon';
import { ResilientImage } from './ResilientImage';

interface PhotoLightboxProps {
  photo: GalleryPhoto | null;
  photos?: GalleryPhoto[];
  authToken?: string;
  onSelectPhoto?: (photo: GalleryPhoto) => void;
  onClose: () => void;
}

export function PhotoLightbox({
  photo,
  photos,
  authToken,
  onSelectPhoto,
  onClose,
}: PhotoLightboxProps) {
  const [downloading, setDownloading] = useState(false);

  const hasList = Boolean(photos && photos.length > 1 && onSelectPhoto);
  const currentIndex =
    photo && photos ? photos.findIndex((item) => item.id === photo.id) : -1;
  const canNavigate = hasList && currentIndex >= 0;

  const handlePrev = () => {
    if (!canNavigate || !photos || !onSelectPhoto) return;
    const prevIndex = (currentIndex - 1 + photos.length) % photos.length;
    onSelectPhoto(photos[prevIndex]);
  };

  const handleNext = () => {
    if (!canNavigate || !photos || !onSelectPhoto) return;
    const nextIndex = (currentIndex + 1) % photos.length;
    onSelectPhoto(photos[nextIndex]);
  };

  useEffect(() => {
    if (!photo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && canNavigate && photos && onSelectPhoto) {
        const prevIndex = (currentIndex - 1 + photos.length) % photos.length;
        onSelectPhoto(photos[prevIndex]);
      } else if (e.key === 'ArrowRight' && canNavigate && photos && onSelectPhoto) {
        const nextIndex = (currentIndex + 1) % photos.length;
        onSelectPhoto(photos[nextIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photo, canNavigate, currentIndex, photos, onSelectPhoto, onClose]);

  if (!photo) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadPhoto(
        photo.downloadUrl || photo.src,
        photo.title,
        photo.originalFilename,
        authToken
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-caption"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-negro-suave/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md md:p-gutter-lg max-w-2xl w-full shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 id="lightbox-caption" className="font-headline text-title-lg text-light-primary truncate">
              {photo.title}
            </h3>
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Compartida por {photo.author}
              {canNavigate && photos ? ` · ${currentIndex + 1} de ${photos.length}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista ampliada"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-primary hover:bg-light-secondary-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="close" className="w-[18px] h-[18px]" />
          </button>
        </header>

        <div className="relative rounded-lg overflow-hidden bg-light-surface-container mb-4 flex items-center justify-center min-h-56">
          <ResilientImage
            src={photo.src}
            alt={photo.alt}
            fallbackLabel={photo.title}
            className="w-full max-h-[65vh] object-contain"
          />

          {canNavigate && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Fotografía anterior"
                className="absolute left-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface/90 text-light-primary border border-dorado/40 shadow-sm hover:bg-light-secondary-container transition-colors cursor-pointer"
              >
                <AppIcon name="chevron_left" className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Siguiente fotografía"
                className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface/90 text-light-primary border border-dorado/40 shadow-sm hover:bg-light-secondary-container transition-colors cursor-pointer"
              >
                <AppIcon name="chevron_right" className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2">
          {canNavigate && (
            <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors cursor-pointer"
              >
                <AppIcon name="arrow_back" className="w-4 h-4" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors cursor-pointer"
              >
                <span>Siguiente</span>
                <AppIcon name="arrow_forward" className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="w-full sm:w-auto sm:ml-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
          >
            <AppIcon name="download" className="w-[18px] h-[18px]" />
            <span>{downloading ? 'Preparando descarga…' : 'Descargar fotografía'}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
