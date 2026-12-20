import { useEffect, useState } from 'react';
import { WEDDING_CONFIG } from '../config/weddingConfig';
import { getHavanaCountdown, type CountdownSnapshot } from '../utils/dateTime';

export function CountdownSection() {
  const [countdown, setCountdown] = useState<CountdownSnapshot>(() =>
    getHavanaCountdown(WEDDING_CONFIG.targetDateIsoHavana)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getHavanaCountdown(WEDDING_CONFIG.targetDateIsoHavana));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      id="cuenta-regresiva"
      className="px-page-margin md:px-gutter-lg py-10 md:py-14 bg-light-surface-container-low border-y border-light-secondary-container"
    >
      <div className="max-w-4xl mx-auto flex flex-col items-center text-center gap-gutter-md md:gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-gold-text uppercase tracking-widest">
            Cuenta regresiva · Hora de La Habana
          </span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
            {countdown.isPast
              ? '¡Llegó el gran día de Alison & Luis!'
              : 'Cada vez falta menos para nuestro gran día'}
          </h2>
        </div>

        <div className="grid grid-cols-4 gap-gutter-sm md:gap-gutter-lg w-full max-w-2xl pt-1">
          {[
            { value: countdown.days, label: 'Días', highlight: false },
            { value: countdown.hours, label: 'Horas', highlight: false },
            { value: countdown.minutes, label: 'Minutos', highlight: false },
            { value: countdown.seconds, label: 'Segundos', highlight: true },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg md:rounded-xl bg-light-surface border border-dorado/40 py-3 md:py-6 px-1 md:px-4 flex flex-col items-center justify-center shadow-2xs"
            >
              <span
                className={`font-headline text-headline-md md:text-headline-lg tabular-nums leading-none ${
                  item.highlight ? 'text-gold-text' : 'text-light-primary'
                }`}
              >
                {item.value}
              </span>
              <span className="font-label text-label-sm md:text-label-md text-light-on-surface-variant mt-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
