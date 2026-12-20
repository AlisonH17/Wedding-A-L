import { WEDDING_CONFIG } from '../config/weddingConfig';
import type { AttendanceChoice } from '../types/wedding';

export function buildWhatsAppRsvpMessage(
  guestName: string,
  attendance: AttendanceChoice,
  note?: string
): string {
  const cleanName = guestName.trim();
  const baseGreeting = cleanName
    ? `Hola Alison y Luis, soy ${cleanName}.`
    : 'Hola Alison y Luis.';
  const attendanceText =
    attendance === 'Sí, asistiré'
      ? 'Quisiera confirmar mi asistencia a vuestra boda del 23 de diciembre de 2026.'
      : 'Lamentablemente no podré asistir a vuestra boda del 23 de diciembre de 2026, pero les envío mis mejores deseos.';
  const cleanNote = note?.trim();
  return cleanNote
    ? `${baseGreeting} ${attendanceText} Nota: ${cleanNote}`
    : `${baseGreeting} ${attendanceText}`;
}

export function buildWhatsAppUrl(message: string, whatsappNumber?: string): string {
  const digits = (whatsappNumber || WEDDING_CONFIG.whatsappNumber).replace(/\D/g, '');
  const targetNumber = digits.length >= 8 ? digits : WEDDING_CONFIG.whatsappNumber;
  return `https://wa.me/${targetNumber}?text=${encodeURIComponent(message)}`;
}
