import { WEDDING_CONFIG } from '../config/weddingConfig';
import { AppIcon } from './AppIcon';
import { ResilientImage } from './ResilientImage';

interface CoupleMessageSectionProps {
  quote?: string;
  coupleNames?: string;
}

export function CoupleMessageSection({
  quote = WEDDING_CONFIG.coupleMessage.quote,
  coupleNames = WEDDING_CONFIG.coupleNames,
}: CoupleMessageSectionProps) {
  return (
    <section
      id="mensaje"
      className="px-page-margin md:px-gutter-lg py-12 md:py-16 bg-light-surface-container border-y border-light-secondary-container"
    >
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-gutter-lg md:gap-gutter-xl items-center">
        <div className="md:col-span-6 flex justify-center">
          <div className="w-full max-w-xs sm:max-w-sm rounded-xl overflow-hidden border border-dorado/40 shadow-sm bg-azul-pastel/40">
            <ResilientImage
              src={WEDDING_CONFIG.coupleMessage.image}
              alt={WEDDING_CONFIG.coupleMessage.imageAlt}
              fallbackLabel={coupleNames}
              className="w-full aspect-[3/4] object-cover object-center"
            />
          </div>
        </div>

        <div className="md:col-span-6 flex flex-col items-center md:items-start gap-gutter-md text-center md:text-left">
          <AppIcon name="favorite" className="w-7 h-7 md:w-8 md:h-8 text-dorado" />
          <blockquote className="font-headline text-body-lg md:text-headline-md text-light-on-surface italic leading-relaxed text-pretty">
            «{quote}»
          </blockquote>
          <p className="font-display text-display-md-mobile md:text-display-md text-light-primary leading-none">
            {coupleNames}
          </p>
        </div>
      </div>
    </section>
  );
}
