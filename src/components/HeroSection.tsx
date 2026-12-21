import { WEDDING_CONFIG } from '../config/weddingConfig';
import { publicAsset } from '../utils/publicAssets';
import { AppIcon } from './AppIcon';

interface HeroSectionProps {
  coupleNames?: string;
  heroSubtitle?: string;
  heroScriptTitle?: string;
  heroClosingNote?: string;
  ceremonyTime?: string;
  receptionTime?: string;
}

export function HeroSection({
  coupleNames = WEDDING_CONFIG.coupleNames,
  heroSubtitle = WEDDING_CONFIG.heroSubtitle,
  heroScriptTitle = WEDDING_CONFIG.heroScriptTitle,
  heroClosingNote = WEDDING_CONFIG.heroClosingNote,
  ceremonyTime = WEDDING_CONFIG.ceremony.time,
  receptionTime = WEDDING_CONFIG.reception.time,
}: HeroSectionProps) {
  const parts = coupleNames.split('&').map((s) => s.trim());
  const firstName = parts.length === 2 && parts[0] ? parts[0] : 'Alison';
  const secondName = parts.length === 2 && parts[1] ? parts[1] : 'Luis';

  return (
    <section
      id="portada"
      className="relative px-page-margin md:px-gutter-lg pt-8 pb-12 md:py-14 flex flex-col items-center text-center overflow-hidden bg-[#D9EFF9]"
    >
      <div
        className="relative z-10 w-full max-w-4xl mx-auto rounded-2xl bg-[#F7FBFE] bg-no-repeat bg-[length:145%_auto] bg-bottom sm:bg-[length:100%_100%] sm:bg-center border border-dorado/50 px-6 sm:px-20 md:px-28 py-8 md:py-10 flex flex-col items-center text-center gap-2.5 md:gap-3.5 shadow-md"
        style={{ backgroundImage: `url("${publicAsset('assets/aistudio/Fondo_Acuarela_Azul_y_Dorado_Floral_1c1c580e.png')}")` }}
      >
        <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-azul-acuarela/90 text-light-on-secondary-container font-label text-label-sm md:text-label-md uppercase tracking-widest">
          Nos casamos
        </span>

        {/* Composición tipográfica escalonada fiel a la tarjeta impresa */}
        <h1 className="select-none flex flex-col items-center leading-none pt-1" aria-label={coupleNames}>
          <span className="font-display text-[52px] sm:text-[64px] md:text-[74px] text-azul-petroleo leading-[0.85] -translate-x-4 sm:-translate-x-7">
            {firstName}
          </span>
          <span className="flex items-center justify-center gap-2 -mt-2 sm:-mt-3">
            <span
              className="font-headline italic text-[30px] sm:text-[38px] text-light-surface drop-shadow-[1px_1px_0px_#075A7D] [-webkit-text-stroke:1.2px_#075A7D]"
              aria-hidden="true"
            >
              &amp;
            </span>
            <span className="font-display text-[50px] sm:text-[62px] md:text-[70px] text-azul-luis leading-[0.85] translate-y-2">
              {secondName}
            </span>
          </span>
        </h1>

        <p className="font-headline text-title-lg md:text-headline-md text-negro-suave pt-2">
          {heroSubtitle}
        </p>

        <p className="font-display text-[44px] sm:text-[54px] md:text-[60px] text-dorado leading-[0.95] -mt-1">
          {heroScriptTitle}
        </p>

        {/* Bloque fecha y hora con separador vertical dorado con puntos */}
        <div className="w-full max-w-md pt-1 pb-1 flex items-center justify-center gap-4 sm:gap-8">
          <div className="text-center font-headline text-body-md sm:text-title-lg text-negro-suave leading-snug">
            <p>Miércoles 23 de</p>
            <p>diciembre · 2026</p>
          </div>

          <div className="flex flex-col items-center justify-center h-12" aria-hidden="true">
            <span className="w-1.5 h-1.5 rounded-full bg-dorado" />
            <span className="w-0.5 flex-1 bg-dorado" />
            <span className="w-1.5 h-1.5 rounded-full bg-dorado" />
          </div>

          <div className="text-center font-headline text-body-md sm:text-title-lg text-negro-suave leading-snug tabular-nums">
            <p>Ceremonia · {ceremonyTime}</p>
            <p>Recepción · {receptionTime}</p>
          </div>
        </div>

        {/* Banda celeste acuarela fiel a la invitación impresa */}
        <div className="inline-flex flex-col items-center gap-1 px-6 py-2 rounded-2xl bg-azul-acuarela/90 text-negro-suave font-headline text-body-md sm:text-title-md">
          <span>La Habana, Cuba</span>
        </div>

        <p className="font-headline text-body-md sm:text-body-lg text-negro-suave max-w-sm text-pretty">
          {heroClosingNote}
        </p>

        <a
          href="#cuenta-regresiva"
          className="mt-1 w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-7 py-3 rounded-full bg-light-primary text-light-on-primary hover:opacity-90 transition-opacity"
        >
          <span className="font-label text-label-lg whitespace-nowrap">Descubrir nuestra invitación</span>
          <AppIcon name="arrow_downward" className="w-[18px] h-[18px]" />
        </a>
      </div>
    </section>
  );
}
