import { WEDDING_CONFIG } from '../config/weddingConfig';
import { publicAsset } from '../utils/publicAssets';

interface FooterSectionProps {
  coupleNames?: string;
}

export function FooterSection({ coupleNames = WEDDING_CONFIG.coupleNames }: FooterSectionProps) {
  return (
    <footer
      id="cierre"
      className="relative py-14 md:py-16 px-page-margin md:px-gutter-lg bg-azul-pastel text-center border-t border-light-secondary-container overflow-hidden"
    >
      <div className="pointer-events-none select-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src={publicAsset('assets/aistudio/Fondo_Acuarela_Azul_y_Dorado_Floral_1c1c580e.png')}
          alt=""
          className="w-full h-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-[#D9EFF9]/45" />
      </div>
      <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center gap-gutter-md">
        <p className="font-headline text-headline-md text-light-on-surface text-balance">
          Gracias por formar parte de nuestra historia
        </p>
        <p className="font-display text-display-lg-mobile md:text-display-lg text-light-primary leading-none">
          {coupleNames}
        </p>
        <span className="font-label text-label-sm text-gold-text tracking-widest uppercase tabular-nums">
          23 · 12 · 2026
        </span>
      </div>
    </footer>
  );
}
