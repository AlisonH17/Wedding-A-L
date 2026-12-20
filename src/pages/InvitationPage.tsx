import { useEffect, useState } from 'react';
import { CountdownSection } from '../components/CountdownSection';
import { CoupleMessageSection } from '../components/CoupleMessageSection';
import { EventsSection } from '../components/EventsSection';
import { FooterSection } from '../components/FooterSection';
import { GalleryPreviewSection } from '../components/GalleryPreviewSection';
import { HeroSection } from '../components/HeroSection';
import { Navbar } from '../components/Navbar';
import { RsvpWhatsAppSection } from '../components/RsvpWhatsAppSection';
import { OFFICIAL_SHOWCASE_PHOTOS, WEDDING_CONFIG } from '../config/weddingConfig';
import { fetchGalleryPhotos, fetchPublicConfig } from '../services/galleryService';
import type { PublicSiteConfigResponse } from '../types/api';
import type { AppView, GalleryPhoto } from '../types/wedding';
import { isGalleryUnlockedOnWeddingDay } from '../utils/dateTime';

interface InvitationPageProps {
  onNavigate: (view: AppView) => void;
}

export function InvitationPage({ onNavigate }: InvitationPageProps) {
  const [siteConfig, setSiteConfig] = useState<PublicSiteConfigResponse | null>(null);
  const [previewPhotos, setPreviewPhotos] = useState<GalleryPhoto[]>(OFFICIAL_SHOWCASE_PHOTOS);
  const [showingLivePhotos, setShowingLivePhotos] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    let active = true;

    fetchPublicConfig()
      .then(async (cfg) => {
        if (!active) return;
        setSiteConfig(cfg);

        const unlockedByDate =
          cfg.galleryUnlockedByDate &&
          isGalleryUnlockedOnWeddingDay(cfg.galleryUnlockAt || WEDDING_CONFIG.galleryUnlockIsoHavana);

        // Si ya es el día de la boda y la galería es pública, cargar las 4 fotos aprobadas más recientes de Google Drive
        if (unlockedByDate && !cfg.galleryAccessEnabled) {
          try {
            const list = await fetchGalleryPhotos({ limit: 4, offset: 0 });
            if (active && list.photos.length > 0) {
              setPreviewPhotos(list.photos);
              setShowingLivePhotos(true);
            }
          } catch {
            // Mantener las tarjetas oficiales locales si aún no hay fotos públicas
          }
        }
      })
      .catch(() => {
        // En vista estática sin Apps Script configurado, usar configuración oficial local sin errores visibles
      });

    return () => {
      active = false;
    };
  }, []);

  const content = siteConfig?.content ?? {};
  const coupleNames = content.couple_names || WEDDING_CONFIG.coupleNames;

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface">
      <Navbar coupleNames={coupleNames} onNavigate={onNavigate} />
      <main className="flex-1 flex flex-col">
        <HeroSection
          coupleNames={coupleNames}
          heroSubtitle={content.hero_subtitle || WEDDING_CONFIG.heroSubtitle}
          heroScriptTitle={content.hero_script_title || WEDDING_CONFIG.heroScriptTitle}
          heroClosingNote={content.hero_closing_note || WEDDING_CONFIG.heroClosingNote}
          ceremonyTime={content.ceremony_time || WEDDING_CONFIG.ceremony.time}
          receptionTime={content.reception_time || WEDDING_CONFIG.reception.time}
        />
        <CountdownSection />
        <EventsSection
          ceremony={{
            venue: content.ceremony_venue,
            address: content.ceremony_address,
            time: content.ceremony_time,
          }}
          reception={{
            venue: content.reception_venue,
            address: content.reception_address,
            time: content.reception_time,
          }}
        />
        <CoupleMessageSection
          coupleNames={coupleNames}
          quote={content.couple_message_quote || WEDDING_CONFIG.coupleMessage.quote}
        />
        <RsvpWhatsAppSection
          whatsappNumber={siteConfig?.whatsappNumber || WEDDING_CONFIG.whatsappNumber}
        />
        <GalleryPreviewSection
          photos={previewPhotos}
          showingLivePhotos={showingLivePhotos}
          isPrivateGallery={siteConfig ? siteConfig.galleryAccessEnabled : true}
          unlockAtIso={siteConfig?.galleryUnlockAt || WEDDING_CONFIG.galleryUnlockIsoHavana}
          serverDateUnlocked={siteConfig?.galleryUnlockedByDate}
          onNavigate={onNavigate}
        />
      </main>
      <FooterSection coupleNames={coupleNames} />
    </div>
  );
}
