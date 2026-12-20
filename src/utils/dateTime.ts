export interface CountdownSnapshot {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  isPast: boolean;
}

/**
 * Calcula la cuenta regresiva respecto al 23 de diciembre de 2026 a la 1:00 p. m.
 * en la zona horaria America/Havana (UTC-5 en invierno).
 */
export function getHavanaCountdown(targetIsoHavana: string): CountdownSnapshot {
  const targetMs = new Date(targetIsoHavana).getTime();
  const nowMs = Date.now();
  const diff = Math.max(0, targetMs - nowMs);

  return {
    days: String(Math.floor(diff / 86400000)).padStart(2, '0'),
    hours: String(Math.floor((diff / 3600000) % 24)).padStart(2, '0'),
    minutes: String(Math.floor((diff / 60000) % 60)).padStart(2, '0'),
    seconds: String(Math.floor((diff / 1000) % 60)).padStart(2, '0'),
    isPast: diff === 0,
  };
}

export function isGalleryUnlockedOnWeddingDay(
  unlockIsoHavana = '2026-12-23T00:00:00-05:00'
): boolean {
  return Date.now() >= new Date(unlockIsoHavana).getTime();
}

export function getHavanaCurrentClockLabel(): string {
  try {
    return new Intl.DateTimeFormat('es-CU', {
      timeZone: 'America/Havana',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());
  } catch {
    return 'Hora de La Habana';
  }
}
