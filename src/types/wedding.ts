export type AppView = 'invitation' | 'gallery' | 'admin';

export type AttendanceChoice = 'Sí, asistiré' | 'No podré asistir';

export interface GalleryPhoto {
  id: string;
  src: string;
  downloadUrl?: string;
  originalFilename?: string;
  title: string;
  alt: string;
  author: string;
  createdAt: string;
  isSample?: boolean;
  aspectHint?: 'portrait' | 'landscape' | 'square';
}

export interface RsvpEntry {
  id: string;
  name: string;
  attendance: AttendanceChoice;
  createdAt: string;
  note?: string;
}
