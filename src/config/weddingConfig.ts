import type { GalleryPhoto } from '../types/wedding';
import { publicAsset } from '../utils/publicAssets';

export const WEDDING_CONFIG = {
  whatsappNumber: '5356588022',
  coupleNames: 'Alison & Luis',
  dateDisplay: 'Miércoles 23 de diciembre de 2026',
  shortDateDisplay: 'Miércoles 23 de diciembre',
  timezone: 'America/Havana',
  // 23 de diciembre de 2026, 1:00 p. m. en La Habana (UTC-5 en diciembre)
  targetDateIsoHavana: '2026-12-23T13:00:00-05:00',
  heroSubtitle: 'Te invitamos a celebrar',
  heroScriptTitle: 'Nuestra Boda',
  heroClosingNote: 'Es un día muy especial, esperamos contar con su presencia.',
  invitationBackgroundImage: publicAsset('assets/aistudio/1_e8bf11ae.png'),
  invitationSecondaryBackgroundImage: publicAsset('assets/aistudio/2_1a25012f.png'),
  ceremony: {
    title: 'Nuestra Ceremonia',
    subtitle: 'Acompáñanos en el sí más importante de nuestras vidas',
    date: 'Miércoles, 23 de diciembre de 2026',
    time: '1:00 p. m.',
    venue: 'Palacio de los Matrimonios del Vedado',
    address: 'Calle 25 entre M y N, Vedado',
    image: publicAsset('assets/aistudio/Palacio_de_los_matrimonios_del_Vedado_247f2e6b.jpg'),
    imageAlt: 'Fachada del Palacio de los Matrimonios del Vedado',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Palacio+de+los+Matrimonios+del+Vedado+Calle+25+entre+M+y+N+La+Habana',
  },
  reception: {
    title: 'Nuestra Recepción',
    subtitle: 'Brindis, música y celebración junto a quienes más queremos',
    date: 'Miércoles, 23 de diciembre de 2026',
    time: '2:00 p. m.',
    venue: 'Asociación Culinaria de La Habana - Casa del Chef',
    address: 'Calle Xifré entre Estrella y Maloja, Centro Habana',
    image: publicAsset('assets/aistudio/asociaci_on_culinaria_de_la_habana-_casa_del_chef_f89c6245.jpg'),
    imageAlt: 'Fachada de la Asociación Culinaria de La Habana - Casa del Chef',
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Asociacion+Culinaria+de+La+Habana+Casa+del+Chef+Calle+Xifre+Centro+Habana',
  },
  coupleMessage: {
    quote:
      'Hay momentos que se convierten en recuerdos para toda la vida. Nos haría muy felices compartir este día tan especial contigo.',
    image: publicAsset('assets/aistudio/1_e8bf11ae.png'),
    imageAlt: 'Invitación oficial de boda de Alison y Luis con flores en acuarela celeste y dorado',
    referenceCards: [
      publicAsset('assets/aistudio/1_e8bf11ae.png'),
      publicAsset('assets/aistudio/2_1a25012f.png'),
    ],
  },
} as const;

export const OFFICIAL_SHOWCASE_PHOTOS: GalleryPhoto[] = [
  {
    id: 'official-invitacion-ceremonia',
    src: publicAsset('assets/aistudio/1_e8bf11ae.png'),
    title: 'Invitación Ceremonia · Alison & Luis',
    alt: 'Tarjeta de invitación de boda para la ceremonia en el Vedado',
    author: 'Alison & Luis',
    createdAt: '2026-12-23T13:00:00-05:00',
    aspectHint: 'portrait',
  },
  {
    id: 'official-palacio-vedado',
    src: publicAsset('assets/aistudio/Palacio_de_los_matrimonios_del_Vedado_247f2e6b.jpg'),
    title: 'Palacio de los Matrimonios del Vedado',
    alt: 'Fachada del Palacio de los Matrimonios del Vedado',
    author: 'Lugar de la ceremonia',
    createdAt: '2026-12-23T13:15:00-05:00',
    aspectHint: 'landscape',
  },
  {
    id: 'official-casa-chef',
    src: publicAsset('assets/aistudio/asociaci_on_culinaria_de_la_habana-_casa_del_chef_f89c6245.jpg'),
    title: 'Casa del Chef · Centro Habana',
    alt: 'Fachada de la Asociación Culinaria de La Habana - Casa del Chef',
    author: 'Lugar de la recepción',
    createdAt: '2026-12-23T14:00:00-05:00',
    aspectHint: 'square',
  },
  {
    id: 'official-invitacion-recepcion',
    src: publicAsset('assets/aistudio/2_1a25012f.png'),
    title: 'Invitación Recepción · Alison & Luis',
    alt: 'Tarjeta de invitación de boda para la recepción en Casa del Chef',
    author: 'Alison & Luis',
    createdAt: '2026-12-23T14:15:00-05:00',
    aspectHint: 'portrait',
  },
];
