import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Church,
  Clock,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  FilePenLine,
  FolderArchive,
  Heart,
  ImageOff,
  ImagePlus,
  Images,
  LayoutDashboard,
  Lock,
  LockOpen,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  WifiOff,
  Wine,
  X,
  XCircle,
} from 'lucide-react';

export type AppIconName =
  | 'add_photo_alternate'
  | 'admin_panel_settings'
  | 'arrow_back'
  | 'arrow_downward'
  | 'arrow_forward'
  | 'broken_image'
  | 'cancel'
  | 'chat'
  | 'check'
  | 'check_circle'
  | 'chevron_left'
  | 'chevron_right'
  | 'church'
  | 'close'
  | 'cloud_off'
  | 'cloud_upload'
  | 'content_copy'
  | 'dashboard'
  | 'delete'
  | 'download'
  | 'edit_note'
  | 'error_outline'
  | 'favorite'
  | 'folder_zip'
  | 'local_bar'
  | 'location_on'
  | 'lock'
  | 'lock_open'
  | 'logout'
  | 'menu'
  | 'photo_camera'
  | 'photo_library'
  | 'qr_code_2'
  | 'refresh'
  | 'schedule'
  | 'tune'
  | 'wifi_off';

const ICON_MAP = {
  add_photo_alternate: ImagePlus,
  admin_panel_settings: ShieldCheck,
  arrow_back: ArrowLeft,
  arrow_downward: ArrowDown,
  arrow_forward: ArrowRight,
  broken_image: ImageOff,
  cancel: XCircle,
  chat: MessageCircle,
  check: Check,
  check_circle: CheckCircle2,
  chevron_left: ChevronLeft,
  chevron_right: ChevronRight,
  church: Church,
  close: X,
  cloud_off: CloudOff,
  cloud_upload: CloudUpload,
  content_copy: Copy,
  dashboard: LayoutDashboard,
  delete: Trash2,
  download: Download,
  edit_note: FilePenLine,
  error_outline: AlertCircle,
  favorite: Heart,
  folder_zip: FolderArchive,
  local_bar: Wine,
  location_on: MapPin,
  lock: Lock,
  lock_open: LockOpen,
  logout: LogOut,
  menu: Menu,
  photo_camera: Camera,
  photo_library: Images,
  qr_code_2: QrCode,
  refresh: RefreshCw,
  schedule: Clock,
  tune: SlidersHorizontal,
  wifi_off: WifiOff,
} as const;

interface AppIconProps {
  name: AppIconName;
  className?: string;
}

export function AppIcon({ name, className = 'w-4 h-4' }: AppIconProps) {
  const Component = ICON_MAP[name];
  return <Component className={className} strokeWidth={1.9} aria-hidden="true" />;
}
