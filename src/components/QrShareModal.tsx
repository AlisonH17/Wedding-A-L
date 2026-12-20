import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { AppIcon } from './AppIcon';

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
  onOpenGallery?: () => void;
  showOpenGalleryButton?: boolean;
}

export function QrShareModal({
  open,
  onClose,
  onOpenGallery,
  showOpenGalleryButton = true,
}: QrShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const galleryUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/#galeria-completa` : '';

  useEffect(() => {
    if (!open || !galleryUrl) return;
    let cancelled = false;
    QRCode.toDataURL(galleryUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#075A7D',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [open, galleryUrl]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(galleryUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'qr-galeria-boda-alison-y-luis.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-negro-suave/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-lg max-w-sm w-full shadow-lg flex flex-col items-center text-center gap-gutter-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between">
          <h3 id="qr-modal-title" className="font-headline text-title-lg text-light-primary">
            Acceso rápido con QR
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar código QR"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-primary hover:bg-light-secondary-container transition-colors cursor-pointer"
          >
            <AppIcon name="close" className="w-[18px] h-[18px]" />
          </button>
        </div>

        <div className="w-48 h-48 rounded-xl bg-white border border-dorado/40 p-3 flex items-center justify-center shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Código QR para acceder a la galería de la boda de Alison y Luis"
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full rounded-lg bg-light-surface-container animate-pulse" />
          )}
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant">
          Comparte este código QR durante la boda para que los invitados abran el álbum online y suban sus fotos.
        </p>

        <div className="w-full flex flex-col gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-dorado/40 font-label text-label-md hover:bg-light-secondary transition-colors cursor-pointer"
          >
            <AppIcon name={copied ? 'check' : 'content_copy'} className="w-4 h-4" />
            <span>{copied ? 'Enlace copiado' : 'Copiar enlace de la galería'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-surface-container text-light-primary border border-light-outline-variant font-label text-label-md hover:bg-light-secondary-container transition-colors disabled:opacity-50 cursor-pointer"
          >
            <AppIcon name="qr_code_2" className="w-4 h-4" />
            <span>Descargar QR (PNG)</span>
          </button>

          {showOpenGalleryButton && onOpenGallery && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGallery();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
            >
              <AppIcon name="photo_library" className="w-[18px] h-[18px]" />
              <span>Abrir galería completa</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
