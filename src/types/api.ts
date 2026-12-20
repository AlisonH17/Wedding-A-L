export interface PhotoModerationStatusInfo {
  status: 'pending' | 'approved' | 'rejected';
}

export type PhotoModerationStatus = 'pending' | 'approved' | 'rejected';

export interface PublicSiteConfigResponse {
  whatsappNumber: string;
  galleryAccessEnabled: boolean;
  autoPublishPhotos: boolean;
  maxFileSizeMb: number;
  maxFilesPerUpload: number;
  galleryUnlockedByDate: boolean;
  galleryUnlockAt: string;
  content: Record<string, string>;
}

export interface GalleryVerifyRequest {
  accessCode: string;
}

export interface GalleryVerifyResponse {
  ok: boolean;
  accessRequired: boolean;
  galleryToken: string;
  expiresAt: string;
}

export interface CloudPhotoRecord {
  id: string;
  url: string;
  downloadUrl: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  guestName: string;
  caption: string;
  status: PhotoModerationStatus;
  createdAt: string;
}

export interface GalleryListResponse {
  photos: CloudPhotoRecord[];
  total: number;
  hasMore: boolean;
}

export interface GalleryUploadResponse {
  uploaded: CloudPhotoRecord[];
  rejected: Array<{ filename: string; reason: string }>;
}

export interface AdminBootstrapStatusResponse {
  requiresSetup: boolean;
  usesEnvSecret: boolean;
}

export interface AdminLoginRequest {
  passcode: string;
}

export interface AdminLoginResponse {
  token: string;
  expiresAt: string;
}

export interface AdminDashboardResponse {
  totalPhotos: number;
  approvedPhotos: number;
  pendingPhotos: number;
  rejectedPhotos: number;
  totalStorageBytes: number;
  autoPublishPhotos: boolean;
  galleryAccessEnabled: boolean;
  recentPhotos: CloudPhotoRecord[];
}

export interface AdminPhotosListResponse {
  photos: CloudPhotoRecord[];
  total: number;
  hasMore: boolean;
}

export interface AdminConfigResponse {
  whatsappNumber: string;
  galleryAccessEnabled: boolean;
  autoPublishPhotos: boolean;
  maxFileSizeMb: number;
  maxFilesPerUpload: number;
  maxUploadsPerSession: number;
  content: Record<string, string>;
}

export interface AdminUpdatePhotoStatusRequest {
  status: PhotoModerationStatus;
}

export interface AdminUpdateContentRequest {
  content: Record<string, string>;
}

export interface AdminUpdateSettingsRequest {
  whatsappNumber?: string;
  galleryAccessEnabled?: boolean;
  autoPublishPhotos?: boolean;
  maxFileSizeMb?: number;
  maxFilesPerUpload?: number;
  maxUploadsPerSession?: number;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
}
