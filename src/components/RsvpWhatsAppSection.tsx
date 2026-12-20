import { useMemo, useState } from 'react';
import { WEDDING_CONFIG } from '../config/weddingConfig';
import type { AttendanceChoice } from '../types/wedding';
import { buildWhatsAppRsvpMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { AppIcon } from './AppIcon';

interface RsvpWhatsAppSectionProps {
  whatsappNumber?: string;
}

function formatDisplayNumber(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, '');
  if (digits.startsWith('53') && digits.length === 10) {
    return `+53 ${digits.slice(2)}`;
  }
  return `+${digits}`;
}

export function RsvpWhatsAppSection({
  whatsappNumber = WEDDING_CONFIG.whatsappNumber,
}: RsvpWhatsAppSectionProps) {
  const [guestName, setGuestName] = useState('');
  const [attendance, setAttendance] = useState<AttendanceChoice>('Sí, asistiré');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [showPreparedHint, setShowPreparedHint] = useState(false);

  const activeNumber = useMemo(() => {
    const digits = whatsappNumber.replace(/\D/g, '');
    return digits.length >= 8 ? digits : WEDDING_CONFIG.whatsappNumber;
  }, [whatsappNumber]);

  const previewMessage = useMemo(
    () => buildWhatsAppRsvpMessage(guestName, attendance, note),
    [guestName, attendance, note]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(previewMessage, activeNumber),
    [previewMessage, activeNumber]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(previewMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="rsvp"
      className="px-page-margin md:px-gutter-lg py-12 md:py-16 bg-light-secondary-container/40 md:bg-light-surface"
    >
      <div className="max-w-2xl mx-auto rounded-xl bg-light-surface md:bg-light-surface-container-low border border-dorado/40 p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
        <div className="text-center flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm md:text-label-md text-gold-text uppercase tracking-widest">
            Confirmación de asistencia
          </span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary text-balance">
            ¿Nos acompañas en este día tan especial?
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Envíanos tu confirmación directamente por WhatsApp al {formatDisplayNumber(activeNumber)}.
          </p>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <label className="w-full flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Tu nombre completo</span>
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Ej. Carlos Mendoza"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-gutter-md py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
            />
          </label>

          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-label text-label-md text-light-on-surface mb-1">¿Podrás asistir?</legend>
            <div className="grid grid-cols-2 gap-gutter-sm md:gap-gutter-md">
              <label className="cursor-pointer">
                <input
                  type="radio"
                  name="attendance"
                  value="Sí, asistiré"
                  checked={attendance === 'Sí, asistiré'}
                  onChange={() => setAttendance('Sí, asistiré')}
                  className="sr-only"
                />
                <span
                  className={`flex items-center justify-center gap-2 py-3.5 px-3 md:px-4 rounded-lg border font-label text-label-md md:text-label-lg transition-colors whitespace-nowrap ${
                    attendance === 'Sí, asistiré'
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <AppIcon name="check_circle" className="w-[18px] h-[18px]" />
                  <span>Sí, asistiré</span>
                </span>
              </label>

              <label className="cursor-pointer">
                <input
                  type="radio"
                  name="attendance"
                  value="No podré asistir"
                  checked={attendance === 'No podré asistir'}
                  onChange={() => setAttendance('No podré asistir')}
                  className="sr-only"
                />
                <span
                  className={`flex items-center justify-center gap-2 py-3.5 px-3 md:px-4 rounded-lg border font-label text-label-md md:text-label-lg transition-colors whitespace-nowrap ${
                    attendance === 'No podré asistir'
                      ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
                      : 'border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <AppIcon name="cancel" className="w-[18px] h-[18px]" />
                  <span>No podré asistir</span>
                </span>
              </label>
            </div>
          </fieldset>

          <label className="w-full flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Mensaje adicional (opcional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej. Vamos 2 personas, ¡felicidades!"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-gutter-md py-2.5 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 outline-none"
            />
          </label>

          {/* Vista previa del mensaje */}
          <div className="rounded-lg bg-light-surface border border-light-secondary-container px-4 py-3 text-left">
            <p className="font-label text-label-sm text-gold-text uppercase tracking-wider mb-1">
              Vista previa del mensaje
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant italic">
              «{previewMessage}»
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setShowPreparedHint(true)}
              className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 md:py-4 rounded-full bg-light-primary text-light-on-primary hover:opacity-90 transition-opacity"
            >
              <AppIcon name="chat" className="w-[18px] h-[18px]" />
              <span className="font-label text-label-lg whitespace-nowrap">Confirmar por WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 font-label text-label-md hover:bg-light-secondary transition-colors whitespace-nowrap cursor-pointer"
            >
              <AppIcon name={copied ? 'check' : 'content_copy'} className="w-4 h-4" />
              <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
            </button>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant text-center">
            {showPreparedHint
              ? 'Se abrió WhatsApp con tu mensaje listo. Recuerda pulsar «Enviar» dentro de WhatsApp para hacernos llegar tu confirmación.'
              : 'Al pulsar «Confirmar por WhatsApp» se abrirá la aplicación con el mensaje redactado; deberás enviarlo en el chat para completar tu confirmación.'}
          </p>
        </div>
      </div>
    </section>
  );
}
