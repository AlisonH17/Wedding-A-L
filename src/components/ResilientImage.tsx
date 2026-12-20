import { useEffect, useState } from 'react';
import { fetchDriveMediaBlob, isDriveMediaUrl } from '../services/galleryService';
import { AppIcon } from './AppIcon';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  ariaHidden?: boolean;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  ariaHidden = false,
  loading,
  decoding = 'async',
}: ResilientImageProps) {
  const isDriveSource = Boolean(src && isDriveMediaUrl(src));
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => (isDriveSource ? '' : src));
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);

    if (!src) {
      setResolvedSrc('');
      setHasError(true);
      return;
    }

    if (!isDriveMediaUrl(src)) {
      setResolvedSrc(src);
      return;
    }

    let active = true;
    let objectUrl = '';
    setResolvedSrc('');

    fetchDriveMediaBlob(src)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setResolvedSrc(objectUrl);
      })
      .catch(() => {
        if (active) setHasError(true);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        role={ariaHidden ? undefined : 'img'}
        aria-label={ariaHidden ? undefined : alt}
        aria-hidden={ariaHidden || undefined}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-light-surface-container via-light-secondary-container/70 to-light-surface-container-low text-light-primary/70 p-4 text-center ${className}`}
      >
        <AppIcon name="photo_camera" className="w-8 h-8 text-dorado mb-1" />
        {fallbackLabel && !ariaHidden ? (
          <span className="font-headline text-body-sm text-light-primary">{fallbackLabel}</span>
        ) : null}
      </div>
    );
  }

  if (isDriveSource && !resolvedSrc) {
    return <div className={`bg-light-secondary-container/60 animate-pulse ${className}`} />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={ariaHidden ? '' : alt}
      aria-hidden={ariaHidden || undefined}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
