import { WEDDING_CONFIG } from '../config/weddingConfig';
import { AppIcon, type AppIconName } from './AppIcon';
import { ResilientImage } from './ResilientImage';

interface EventsSectionProps {
  ceremony?: {
    venue?: string;
    address?: string;
    time?: string;
  };
  reception?: {
    venue?: string;
    address?: string;
    time?: string;
  };
}

function buildMapsUrl(venue: string, address: string, defaultVenue: string, defaultUrl: string): string {
  if (venue === defaultVenue && address) {
    return defaultUrl;
  }
  const query = `${venue} ${address} La Habana`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function EventsSection({ ceremony, reception }: EventsSectionProps) {
  const ceremonyVenue = ceremony?.venue || WEDDING_CONFIG.ceremony.venue;
  const ceremonyAddress = ceremony?.address || WEDDING_CONFIG.ceremony.address;
  const ceremonyTime = ceremony?.time || WEDDING_CONFIG.ceremony.time;

  const receptionVenue = reception?.venue || WEDDING_CONFIG.reception.venue;
  const receptionAddress = reception?.address || WEDDING_CONFIG.reception.address;
  const receptionTime = reception?.time || WEDDING_CONFIG.reception.time;

  const events = [
    {
      id: 'ceremonia-card',
      anchorId: undefined,
      icon: 'church' as AppIconName,
      badge: WEDDING_CONFIG.ceremony.title,
      subtitle: WEDDING_CONFIG.ceremony.subtitle,
      date: WEDDING_CONFIG.ceremony.date,
      time: ceremonyTime,
      venue: ceremonyVenue,
      address: ceremonyAddress,
      image: WEDDING_CONFIG.ceremony.image,
      imageAlt: WEDDING_CONFIG.ceremony.imageAlt,
      mapsUrl: buildMapsUrl(
        ceremonyVenue,
        ceremonyAddress,
        WEDDING_CONFIG.ceremony.venue,
        WEDDING_CONFIG.ceremony.mapsUrl
      ),
      isPrimaryCard: false,
    },
    {
      id: 'recepcion-card',
      anchorId: 'recepcion',
      icon: 'local_bar' as AppIconName,
      badge: WEDDING_CONFIG.reception.title,
      subtitle: WEDDING_CONFIG.reception.subtitle,
      date: WEDDING_CONFIG.reception.date,
      time: receptionTime,
      venue: receptionVenue,
      address: receptionAddress,
      image: WEDDING_CONFIG.reception.image,
      imageAlt: WEDDING_CONFIG.reception.imageAlt,
      mapsUrl: buildMapsUrl(
        receptionVenue,
        receptionAddress,
        WEDDING_CONFIG.reception.venue,
        WEDDING_CONFIG.reception.mapsUrl
      ),
      isPrimaryCard: true,
    },
  ];

  return (
    <section id="ceremonia" className="px-page-margin md:px-gutter-lg py-12 md:py-16 bg-light-surface">
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
        {events.map((ev) => (
          <div key={ev.id} id={ev.anchorId} className="flex flex-col gap-gutter-md">
            <div className="flex md:hidden flex-col items-center text-center gap-gutter-xs">
              <AppIcon name={ev.icon} className="w-6 h-6 text-dorado" />
              <h2 className="font-headline text-headline-lg-mobile text-light-primary">{ev.badge}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">{ev.subtitle}</p>
            </div>

            <article
              className={`h-full rounded-xl overflow-hidden flex flex-col shadow-sm ${
                ev.isPrimaryCard
                  ? 'bg-light-surface-container-low border border-light-primary/25'
                  : 'bg-light-surface border border-dorado/40'
              }`}
            >
              <div className="aspect-[4/3] w-full bg-light-secondary-container/40 border-b border-dorado/30 overflow-hidden">
                <ResilientImage
                  src={ev.image}
                  alt={ev.imageAlt}
                  fallbackLabel={ev.venue}
                  className="w-full h-full object-cover object-center"
                />
              </div>

              <div className="p-gutter-lg md:p-gutter-xl flex-1 flex flex-col justify-between gap-gutter-md md:gap-gutter-lg">
                <div className="flex flex-col gap-gutter-sm md:gap-gutter-md">
                  <div className="flex items-center justify-between gap-2 pb-gutter-sm md:pb-0 border-b md:border-b-0 border-light-secondary-container">
                    <span
                      className={`hidden md:inline font-label text-label-md uppercase tracking-wider ${
                        ev.isPrimaryCard ? 'text-light-primary' : 'text-gold-text'
                      }`}
                    >
                      {ev.badge}
                    </span>
                    <span className="md:hidden font-body text-body-sm text-light-on-surface-variant">
                      {ev.date}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-label text-label-md tabular-nums whitespace-nowrap ${
                        ev.isPrimaryCard
                          ? 'bg-light-primary/10 text-light-primary border border-light-primary/20'
                          : 'bg-light-secondary-container text-light-on-secondary-container'
                      }`}
                    >
                      <AppIcon name="schedule" className="w-3.5 h-3.5" />
                      <span>{ev.time}</span>
                    </span>
                  </div>

                  {/* Banda celeste suave evocando el resaltado de las tarjetas impresas */}
                  <div className="rounded-xl bg-azul-acuarela/70 px-3.5 py-2.5">
                    <h3 className="font-headline text-title-lg md:text-headline-md text-light-primary">
                      {ev.venue}
                    </h3>
                  </div>

                  <p className="hidden md:block font-body text-body-md text-light-on-surface-variant">
                    {ev.date}
                  </p>

                  <p className="inline-flex items-start gap-2 font-body text-body-md text-light-on-surface">
                    <AppIcon name="location_on" className="w-[18px] h-[18px] text-light-primary shrink-0 mt-1" />
                    <span>{ev.address}</span>
                  </p>
                </div>

                <a
                  href={ev.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full transition-colors font-label text-label-lg ${
                    ev.isPrimaryCard
                      ? 'bg-light-primary text-light-on-primary hover:opacity-90'
                      : 'bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 hover:bg-light-secondary'
                  }`}
                >
                  <AppIcon name="location_on" className="w-[18px] h-[18px]" />
                  <span className="whitespace-nowrap">Ver ubicación en Google Maps</span>
                </a>
              </div>
            </article>
          </div>
        ))}
      </div>
    </section>
  );
}
