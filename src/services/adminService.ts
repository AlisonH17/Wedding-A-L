import type {
  AdminBootstrapStatusResponse,
  AdminConfigResponse,
  AdminDashboardResponse,
  AdminLoginResponse,
  AdminPhotosListResponse,
  AdminUpdateSettingsRequest,
  CloudPhotoRecord,
  PhotoModerationStatus,
} from '../types/api';
import {
  fetchDriveMediaBlob,
  gasGet,
  gasPost,
  resolveApiUrl,
} from './galleryService';

function mapAdminPhoto(record: CloudPhotoRecord): CloudPhotoRecord {
  return {
    ...record,
    url: resolveApiUrl(record.url),
    downloadUrl: resolveApiUrl(record.downloadUrl),
  };
}

export function fetchAdminBootstrapStatus(): Promise<AdminBootstrapStatusResponse> {
  return gasGet<AdminBootstrapStatusResponse>('admin_bootstrap_status');
}

export function bootstrapAdminPasscode(passcode: string): Promise<AdminLoginResponse> {
  return gasPost<AdminLoginResponse>('admin_bootstrap', { passcode });
}

export function loginAdmin(passcode: string): Promise<AdminLoginResponse> {
  return gasPost<AdminLoginResponse>('admin_login', { passcode });
}

export async function logoutAdmin(token: string): Promise<void> {
  try {
    await gasPost<{ ok: boolean }>('admin_logout', { token });
  } catch {
    // La sesión local en memoria se limpiará igualmente
  }
}

export async function fetchAdminDashboard(token: string): Promise<AdminDashboardResponse> {
  const data = await gasGet<AdminDashboardResponse>('admin_dashboard', { token });
  return {
    ...data,
    recentPhotos: data.recentPhotos.map(mapAdminPhoto),
  };
}

export async function fetchAdminPhotos(
  token: string,
  options: { status?: 'all' | PhotoModerationStatus; limit?: number; offset?: number } = {}
): Promise<AdminPhotosListResponse> {
  const data = await gasGet<AdminPhotosListResponse>('admin_photos', {
    token,
    status: options.status || 'all',
    limit: options.limit ?? 30,
    offset: options.offset ?? 0,
  });
  return {
    ...data,
    photos: data.photos.map(mapAdminPhoto),
  };
}

export async function updateAdminPhotoStatus(
  token: string,
  photoId: string,
  status: PhotoModerationStatus
): Promise<CloudPhotoRecord> {
  const updated = await gasPost<CloudPhotoRecord>('admin_update_photo_status', {
    token,
    photoId,
    status,
  });
  return mapAdminPhoto(updated);
}

export function deleteAdminPhoto(
  token: string,
  photoId: string
): Promise<{ ok: boolean; id: string }> {
  return gasPost<{ ok: boolean; id: string }>('admin_delete_photo', {
    token,
    photoId,
  });
}

export function fetchAdminConfig(token: string): Promise<AdminConfigResponse> {
  return gasGet<AdminConfigResponse>('admin_config', { token });
}

export function updateAdminContent(
  token: string,
  content: Record<string, string>
): Promise<{ content: Record<string, string> }> {
  return gasPost<{ content: Record<string, string> }>('admin_update_content', {
    token,
    content,
  });
}

export function updateAdminSettings(
  token: string,
  settings: AdminUpdateSettingsRequest
): Promise<AdminConfigResponse> {
  return gasPost<AdminConfigResponse>('admin_update_settings', {
    token,
    ...settings,
  });
}

export async function downloadAdminPhotoFile(
  downloadUrl: string,
  token: string,
  originalFilename: string
): Promise<void> {
  const blob = await fetchDriveMediaBlob(downloadUrl, token);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = originalFilename || 'recuerdo.jpg';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
