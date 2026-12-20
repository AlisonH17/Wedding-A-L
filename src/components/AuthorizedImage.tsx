import { useEffect, useState } from 'react';
import { fetchDriveMediaBlob } from '../services/galleryService';
import { AppIcon } from './AppIcon';

interface AuthorizedImageProps {
  src: string;
  token: string;
  alt: string;
  className?: string;
}

export function AuthorizedImage({ src, token, alt, className = '' }: AuthorizedImageProps) {
  const [objectUrl, setObjectUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl = '';

    setFailed(false);
    setObjectUrl('');

    if (!src || !token) {
      setFailed(true);
      return;
    }

    fetchDriveMediaBlob(src, token)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src, token]);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-light-surface-container text-light-primary/60 p-4 text-center ${className}`}
      >
        <AppIcon name="broken_image" className="w-6 h-6 text-dorado" />
      </div>
    );
  }

  if (!objectUrl) {
    return <div className={`bg-light-secondary-container/60 animate-pulse ${className}`} />;
  }

  return <img src={objectUrl} alt={alt} className={className} decoding="async" />;
}
