import { useEffect, useState } from 'react';
import { WEDDING_CONFIG } from '../config/weddingConfig';
import type { AppView, GalleryPhoto } from '../types/wedding';
import { isGalleryUnlockedOnWeddingDay } from '../utils/dateTime';
import { AppIcon } from './AppIcon';
import { PhotoLightbox } from './PhotoLightbox';
import { QrShareModal } from './QrShareModal';
import { ResilientImage } from './ResilientImage';

interface GalleryPreviewSectionProps {
  photos: GalleryPhoto[];
  showingLivePhotos?: boolean;
  isPrivateGallery?: boolean;
  unlockAtIso?: string;
  serverDateUnlocked?: boolean;
  onNavigate: (view: AppView) => void;
}

export function GalleryPreviewSection({
  photos,
  showingLivePhotos = false,
  isPrivateGallery = true,
  unlockAtIso = WEDDING_CONFIG.galleryUnlockIsoHavana,
  serverDateUnlocked,
  onNavigate,
}: GalleryPreviewSectionProps) {
  const [activePhoto, setActivePhoto] = useState<GalleryPhoto | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [clientDateUnlocked, setClientDateUnlocked] = useState<boolean>(() =>
    isGalleryUnlockedOnWeddingDay(unlockAtIso)
  );

  useEffect(() => {
    setClientDateUnlocked(isGalleryUnlockedOnWeddingDay(unlockAtIso));
    const targetMs = new Date(unlockAtIso).getTime();
    if (Number.isNaN(targetMs) || Date.now() >= targetMs) return;

    const timer = window.setInterval(() => {
      if (isGalleryUnlockedOnWeddingDay(unlockAtIso)) {
        setClientDateUnlocked(true);
        window.clearInterval(timer);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [unlockAtIso]);

  const isDateUnlocked =
    serverDateUnlocked !== undefined ? serverDateUnlocked && clientDateUnlocked : clientDateUnlocked;

  const previewPhotos = photos.slice(0, 4);

  return (
    <section
      id="galeria"
      className="px-page-margin md:px-gutter-lg py-12 md:py-16 bg-light-surface-container-low border-t border-light-secondary-container"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-gutter-lg md:gap-gutter-xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md text-center md:text-left">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm md:text-label-md text-gold-text uppercase tracking-widest">
              Galería colaborativa
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary">
              Nuestros recuerdos
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {!isDateUnlocked
                ? 'La galería de fotos aún no está disponible; se desbloqueará automáticamente el día de la boda (23 de diciembre de 2026).'
                : showingLivePhotos
                ? 'Últimas fotografías compartidas por nuestros invitados durante la celebración.'
                : isPrivateGallery
                ? 'Álbum privado para invitados: comparte y descarga los momentos que captures durante nuestra boda.'
                : 'Comparte con nosotros los momentos que captures de este día tan especial.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
          >
            <AppIcon name={isDateUnlocked ? 'photo_library' : 'lock'} className="w-[18px] h-[18px]" />
            <span className="whitespace-nowrap">
              {isDateUnlocked ? 'Abrir galería colaborativa' : 'Disponible el día de la boda'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm md:gap-gutter-md items-start">
          {previewPhotos.map((photo, index) => {
            const aspectClass =
              index === 0 || index === 3
                ? 'aspect-[3/4]'
                : index === 1
                ? 'aspect-[4/3]'
                : 'aspect-square';
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => setActivePhoto(photo)}
                className="group block w-full rounded-md overflow-hidden border border-light-outline-variant bg-light-surface focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
              >
                <ResilientImage
                  src={photo.src}
                  alt={photo.alt}
                  fallbackLabel={photo.title}
                  loading="lazy"
                  className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${aspectClass}`}
                />
              </button>
            );
          })}
        </div>

        {/* Tarjeta de acceso rápido con QR */}
        <button
          type="button"
          onClick={() => setQrOpen(true)}
          className="w-full text-left rounded-xl bg-light-surface border border-dorado/40 p-gutter-md flex items-center gap-gutter-md hover:bg-light-surface-container transition-colors cursor-pointer"
        >
          <div
            className="w-20 h-20 shrink-0 rounded-lg bg-light-surface border border-light-outline-variant p-2 flex items-center justify-center"
            aria-hidden="true"
          >
            <svg viewBox="0 0 36 36" className="w-full h-full text-light-primary" fill="currentColor">
              <rect x="2" y="2" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <rect x="5" y="5" width="4" height="4" />
              <rect x="24" y="2" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <rect x="27" y="5" width="4" height="4" />
              <rect x="2" y="24" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <rect x="5" y="27" width="4" height="4" />
              <rect x="16" y="4" width="3" height="3" />
              <rect x="16" y="10" width="3" height="6" />
              <rect x="10" y="16" width="6" height="3" />
              <rect x="20" y="16" width="4" height="4" />
              <rect x="27" y="16" width="5" height="3" />
              <rect x="16" y="23" width="4" height="4" />
              <rect x="24" y="24" width="4" height="4" />
              <rect x="29" y="29" width="5" height="5" />
            </svg>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-primary">Acceso rápido con QR</span>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {isDateUnlocked
                ? 'Comparte este enlace o código QR durante la boda para que los invitados accedan directamente al álbum online.'
                : 'Guarda o comparte este código QR: el acceso a la galería se habilitará automáticamente el día de la boda.'}
            </p>
          </div>
        </button>
      </div>

      <PhotoLightbox
        photo={activePhoto}
        photos={previewPhotos}
        onSelectPhoto={setActivePhoto}
        onClose={() => setActivePhoto(null)}
      />
      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onOpenGallery={() => onNavigate('gallery')}
      />
    </section>
  );
}
