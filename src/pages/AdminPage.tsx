import { useCallback, useEffect, useState } from 'react';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { AuthorizedImage } from '../components/AuthorizedImage';
import {
  bootstrapAdminPasscode,
  deleteAdminPhoto,
  downloadAdminPhotoFile,
  fetchAdminBootstrapStatus,
  fetchAdminConfig,
  fetchAdminDashboard,
  fetchAdminPhotos,
  loginAdmin,
  logoutAdmin,
  updateAdminContent,
  updateAdminPhotoStatus,
  updateAdminSettings,
} from '../services/adminService';
import { ApiRequestError, BackendUnavailableError } from '../services/galleryService';
import type {
  AdminBootstrapStatusResponse,
  AdminConfigResponse,
  AdminDashboardResponse,
  CloudPhotoRecord,
  PhotoModerationStatus,
} from '../types/api';
import type { AppView } from '../types/wedding';

interface AdminPageProps {
  onNavigate: (view: AppView) => void;
}

type AdminTab = 'resumen' | 'moderacion' | 'contenidos' | 'configuracion';
type PhotoFilter = 'all' | PhotoModerationStatus;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function statusLabel(status: PhotoModerationStatus): string {
  if (status === 'approved') return 'Publicada';
  if (status === 'pending') return 'Pendiente';
  return 'Rechazada';
}

function statusBadgeClasses(status: PhotoModerationStatus): string {
  if (status === 'approved') {
    return 'bg-light-secondary-container text-light-primary border-light-primary/20';
  }
  if (status === 'pending') {
    return 'bg-dorado/15 text-gold-text border-dorado/40';
  }
  return 'bg-light-error-container text-light-on-error-container border-light-error/30';
}

export function AdminPage({ onNavigate }: AdminPageProps) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Sesión exclusivamente en memoria React (nunca localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [bootstrapStatus, setBootstrapStatus] = useState<AdminBootstrapStatusResponse | null>(null);

  // Formularios de acceso / configuración inicial
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Navegación interna
  const [activeTab, setActiveTab] = useState<AdminTab>('resumen');

  // Datos de Resumen
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  // Moderación de fotografías
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>('all');
  const [photos, setPhotos] = useState<CloudPhotoRecord[]>([]);
  const [photosTotal, setPhotosTotal] = useState(0);
  const [photosHasMore, setPhotosHasMore] = useState(false);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [loadingMorePhotos, setLoadingMorePhotos] = useState(false);
  const [busyPhotoId, setBusyPhotoId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<CloudPhotoRecord | null>(null);
  const [moderationMessage, setModerationMessage] = useState<string | null>(null);

  // Edición de contenidos y configuraciones
  const [adminConfig, setAdminConfig] = useState<AdminConfigResponse | null>(null);
  const [contentForm, setContentForm] = useState<Record<string, string>>({});
  const [savingContent, setSavingContent] = useState(false);
  const [contentFeedback, setContentFeedback] = useState<string | null>(null);

  const [settingsForm, setSettingsForm] = useState({
    whatsappNumber: '5356588022',
    galleryAccessEnabled: true,
    autoPublishPhotos: true,
    maxFileSizeMb: 20,
    maxFilesPerUpload: 10,
    maxUploadsPerSession: 30,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);

  const [panelError, setPanelError] = useState<string | null>(null);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!previewPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPhoto]);

  const handleUnauthorized = useCallback(() => {
    setAdminToken(null);
    setDashboard(null);
    setAdminConfig(null);
    setPhotos([]);
    setAuthError('Tu sesión administrativa expiró. Inicia sesión nuevamente.');
  }, []);

  const checkBootstrapStatus = useCallback(async () => {
    setBootstrapLoading(true);
    setBackendUnavailable(false);
    setAuthError(null);
    try {
      const status = await fetchAdminBootstrapStatus();
      setBootstrapStatus(status);
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      } else if (err instanceof Error) {
        setAuthError(err.message);
      }
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOnline && !adminToken) {
      void checkBootstrapStatus();
    } else if (!isOnline) {
      setBootstrapLoading(false);
    }
  }, [isOnline, adminToken, checkBootstrapStatus]);

  const loadDashboardAndConfig = useCallback(
    async (token: string) => {
      setDashboardLoading(true);
      setPanelError(null);
      try {
        const [dash, cfg] = await Promise.all([
          fetchAdminDashboard(token),
          fetchAdminConfig(token),
        ]);
        setDashboard(dash);
        setAdminConfig(cfg);
        setContentForm(cfg.content);
        setSettingsForm({
          whatsappNumber: cfg.whatsappNumber,
          galleryAccessEnabled: cfg.galleryAccessEnabled,
          autoPublishPhotos: cfg.autoPublishPhotos,
          maxFileSizeMb: cfg.maxFileSizeMb,
          maxFilesPerUpload: cfg.maxFilesPerUpload,
          maxUploadsPerSession: cfg.maxUploadsPerSession,
        });
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          handleUnauthorized();
        } else if (err instanceof BackendUnavailableError) {
          setBackendUnavailable(true);
        } else if (err instanceof Error) {
          setPanelError(err.message);
        }
      } finally {
        setDashboardLoading(false);
      }
    },
    [handleUnauthorized]
  );

  const loadAdminPhotos = useCallback(
    async (token: string, filter: PhotoFilter, offset: number, append: boolean) => {
      if (append) setLoadingMorePhotos(true);
      else setPhotosLoading(true);
      setPanelError(null);

      try {
        const res = await fetchAdminPhotos(token, {
          status: filter,
          limit: 30,
          offset,
        });
        setPhotosTotal(res.total);
        setPhotosHasMore(res.hasMore);
        setPhotos((prev) => {
          if (!append) return res.photos;
          const seen = new Set(prev.map((p) => p.id));
          const merged = [...prev];
          for (const item of res.photos) {
            if (!seen.has(item.id)) merged.push(item);
          }
          return merged;
        });
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          handleUnauthorized();
        } else if (err instanceof Error) {
          setPanelError(err.message);
        }
      } finally {
        setPhotosLoading(false);
        setLoadingMorePhotos(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    if (adminToken && isOnline) {
      void loadDashboardAndConfig(adminToken);
    }
  }, [adminToken, isOnline, loadDashboardAndConfig]);

  useEffect(() => {
    if (adminToken && isOnline && activeTab === 'moderacion') {
      void loadAdminPhotos(adminToken, photoFilter, 0, false);
    }
  }, [adminToken, isOnline, activeTab, photoFilter, loadAdminPhotos]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) {
      setAuthError('Ingresa tu clave de acceso.');
      return;
    }
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await loginAdmin(passcodeInput.trim());
      setAdminToken(res.token);
      setPasscodeInput('');
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      } else if (err instanceof ApiRequestError && err.code === 'SETUP_REQUIRED') {
        await checkBootstrapStatus();
      } else if (err instanceof Error) {
        setAuthError(err.message);
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pass = passcodeInput.trim();
    if (pass.length < 8) {
      setAuthError('La clave inicial debe tener al menos 8 caracteres.');
      return;
    }
    if (pass !== confirmPasscodeInput.trim()) {
      setAuthError('Las claves ingresadas no coinciden.');
      return;
    }
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await bootstrapAdminPasscode(pass);
      setAdminToken(res.token);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
    } catch (err) {
      if (err instanceof BackendUnavailableError) {
        setBackendUnavailable(true);
      } else if (err instanceof Error) {
        setAuthError(err.message);
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await logoutAdmin(adminToken);
    }
    setAdminToken(null);
    setDashboard(null);
    setAdminConfig(null);
    setPhotos([]);
    setPreviewPhoto(null);
  };

  const handleChangePhotoStatus = async (photoId: string, nextStatus: PhotoModerationStatus) => {
    if (!adminToken || busyPhotoId) return;
    setBusyPhotoId(photoId);
    setModerationMessage(null);
    try {
      const updated = await updateAdminPhotoStatus(adminToken, photoId, nextStatus);
      setPhotos((prev) => {
        if (photoFilter !== 'all' && updated.status !== photoFilter) {
          return prev.filter((p) => p.id !== photoId);
        }
        return prev.map((p) => (p.id === photoId ? updated : p));
      });
      if (previewPhoto?.id === photoId) {
        setPreviewPhoto(updated);
      }
      setModerationMessage(`Fotografía marcada como "${statusLabel(nextStatus)}".`);
      void loadDashboardAndConfig(adminToken);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        handleUnauthorized();
      } else if (err instanceof Error) {
        setPanelError(err.message);
      }
    } finally {
      setBusyPhotoId(null);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!adminToken || busyPhotoId) return;
    setBusyPhotoId(photoId);
    setModerationMessage(null);
    try {
      await deleteAdminPhoto(adminToken, photoId);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      setPhotosTotal((prev) => Math.max(0, prev - 1));
      setConfirmDeleteId(null);
      if (previewPhoto?.id === photoId) {
        setPreviewPhoto(null);
      }
      setModerationMessage('Fotografía movida a la papelera de Google Drive y eliminada de la galería.');
      void loadDashboardAndConfig(adminToken);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        handleUnauthorized();
      } else if (err instanceof Error) {
        setPanelError(err.message);
      }
    } finally {
      setBusyPhotoId(null);
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || savingContent) return;
    setSavingContent(true);
    setContentFeedback(null);
    setPanelError(null);
    try {
      const res = await updateAdminContent(adminToken, contentForm);
      setContentForm(res.content);
      setContentFeedback('Textos de la invitación guardados correctamente en Google Drive.');
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        handleUnauthorized();
      } else if (err instanceof Error) {
        setPanelError(err.message);
      }
    } finally {
      setSavingContent(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || savingSettings) return;
    setSavingSettings(true);
    setSettingsFeedback(null);
    setPanelError(null);
    try {
      const updated = await updateAdminSettings(adminToken, settingsForm);
      setAdminConfig(updated);
      setSettingsForm({
        whatsappNumber: updated.whatsappNumber,
        galleryAccessEnabled: updated.galleryAccessEnabled,
        autoPublishPhotos: updated.autoPublishPhotos,
        maxFileSizeMb: updated.maxFileSizeMb,
        maxFilesPerUpload: updated.maxFilesPerUpload,
        maxUploadsPerSession: updated.maxUploadsPerSession,
      });
      setSettingsFeedback('Configuración actualizada correctamente.');
      void loadDashboardAndConfig(adminToken);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        handleUnauthorized();
      } else if (err instanceof Error) {
        setPanelError(err.message);
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const contentFields: Array<{ key: string; label: string; multiline?: boolean }> = [
    { key: 'couple_names', label: 'Nombres de los novios' },
    { key: 'hero_subtitle', label: 'Subtítulo de portada' },
    { key: 'hero_script_title', label: 'Título caligráfico' },
    { key: 'hero_closing_note', label: 'Frase final de portada', multiline: true },
    { key: 'couple_message_quote', label: 'Mensaje romántico de los novios', multiline: true },
    { key: 'ceremony_venue', label: 'Lugar de la ceremonia' },
    { key: 'ceremony_address', label: 'Dirección de la ceremonia' },
    { key: 'ceremony_time', label: 'Hora de la ceremonia' },
    { key: 'reception_venue', label: 'Lugar de la recepción' },
    { key: 'reception_address', label: 'Dirección de la recepción' },
    { key: 'reception_time', label: 'Hora de la recepción' },
  ];

  return (
    <div className="min-h-screen w-full bg-light-surface-container-low flex flex-col">
      <header className="sticky top-0 z-40 bg-light-surface/95 backdrop-blur-xs border-b border-light-secondary-container">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-lg py-3 md:py-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('invitation')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" className="w-4 h-4" />
            <span>Invitación</span>
          </button>

          <span className="font-display text-display-md-mobile md:text-display-md text-light-primary leading-none whitespace-nowrap">
            Alison &amp; Luis
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap cursor-pointer"
            >
              <AppIcon name="photo_library" className="w-4 h-4" />
              <span className="hidden sm:inline">Galería</span>
            </button>

            {adminToken && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <AppIcon name="logout" className="w-4 h-4" />
                <span>Salir</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-page-margin md:px-gutter-lg py-8 md:py-10 flex flex-col gap-gutter-lg">
        {!isOnline && (
          <section
            role="alert"
            className="rounded-xl bg-light-error-container/40 border border-light-error/30 p-gutter-xl text-center flex flex-col items-center gap-gutter-sm"
          >
            <AppIcon name="wifi_off" className="w-8 h-8 text-light-error" />
            <h1 className="font-headline text-title-lg text-light-error">Sin conexión a Internet</h1>
            <p className="font-body text-body-sm text-light-on-surface max-w-md">
              El panel administrativo funciona únicamente conectado a Internet para administrar tu galería en Google Drive mediante Google Apps Script.
            </p>
          </section>
        )}

        {isOnline && !adminToken && bootstrapLoading && (
          <section className="max-w-md w-full mx-auto rounded-2xl bg-light-surface border border-dorado/40 p-gutter-xl flex flex-col items-center gap-gutter-sm text-center shadow-xs">
            <div className="w-10 h-10 rounded-full border-2 border-light-primary border-t-transparent animate-spin" />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Verificando acceso administrativo…
            </p>
          </section>
        )}

        {isOnline && !adminToken && !bootstrapLoading && backendUnavailable && (
          <section className="max-w-lg w-full mx-auto rounded-2xl bg-light-surface border border-dorado/40 p-gutter-xl text-center flex flex-col items-center gap-gutter-md shadow-xs">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
              <AppIcon name="cloud_off" className="w-6 h-6" />
            </div>
            <h1 className="font-headline text-title-lg text-light-primary">
              Panel administrativo conectado a Google Drive
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              El inicio de sesión, la moderación de fotos en Google Drive y la edición de textos requieren configurar `VITE_APPS_SCRIPT_URL` con la URL de tu aplicación web en Google Apps Script.
            </p>
            <button
              type="button"
              onClick={() => void checkBootstrapStatus()}
              className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reintentar conexión
            </button>
          </section>
        )}

        {/* Formulario de configuración inicial o inicio de sesión */}
        {isOnline && !adminToken && !bootstrapLoading && !backendUnavailable && (
          <section className="max-w-md w-full mx-auto rounded-2xl bg-light-surface border border-dorado/40 p-gutter-lg md:p-gutter-xl flex flex-col items-center text-center gap-gutter-md shadow-sm">
            <div className="w-14 h-14 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
              <AppIcon
                name={bootstrapStatus?.requiresSetup ? 'admin_panel_settings' : 'lock'}
                className="w-7 h-7"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                Panel de los novios
              </span>
              <h1 className="font-headline text-headline-lg-mobile text-light-primary">
                {bootstrapStatus?.requiresSetup
                  ? 'Configurar clave inicial'
                  : 'Acceso exclusivo de los novios'}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {bootstrapStatus?.requiresSetup
                  ? 'Crea la clave inicial de administración (mínimo 8 caracteres). Quedará protegida en el servidor.'
                  : 'Ingresa la clave administrativa para moderar fotografías y editar los detalles de la boda.'}
              </p>
            </div>

            {bootstrapStatus?.requiresSetup ? (
              <form onSubmit={handleBootstrapSubmit} className="w-full flex flex-col gap-gutter-sm">
                <label htmlFor="admin-bootstrap-passcode" className="sr-only">
                  Nueva clave inicial de administración
                </label>
                <input
                  id="admin-bootstrap-passcode"
                  type="password"
                  autoComplete="new-password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Nueva clave (mínimo 8 caracteres)"
                  className="w-full px-4 py-3 rounded-full bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-md text-center focus:outline-none focus:border-light-primary"
                />
                <label htmlFor="admin-bootstrap-confirm" className="sr-only">
                  Confirmar clave inicial de administración
                </label>
                <input
                  id="admin-bootstrap-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Confirmar clave inicial"
                  className="w-full px-4 py-3 rounded-full bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-md text-center focus:outline-none focus:border-light-primary"
                />

                {authError && (
                  <p role="alert" className="font-body text-body-sm text-light-error">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                >
                  <span>{authSubmitting ? 'Guardando clave…' : 'Crear clave y entrar'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="w-full flex flex-col gap-gutter-sm">
                <label htmlFor="admin-login-passcode" className="sr-only">
                  Clave administrativa
                </label>
                <input
                  id="admin-login-passcode"
                  type="password"
                  autoComplete="current-password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Clave administrativa"
                  className="w-full px-4 py-3 rounded-full bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-md text-center focus:outline-none focus:border-light-primary"
                />

                {authError && (
                  <p role="alert" className="font-body text-body-sm text-light-error">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                >
                  <AppIcon name="lock_open" className="w-[18px] h-[18px]" />
                  <span>{authSubmitting ? 'Verificando…' : 'Entrar al panel'}</span>
                </button>
              </form>
            )}
          </section>
        )}

        {/* Panel autenticado */}
        {isOnline && adminToken && (
          <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                  Administración de la boda
                </span>
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-primary">
                  Panel de Alison y Luis
                </h1>
              </div>

              <nav
                aria-label="Secciones del panel"
                className="flex flex-wrap gap-1.5 p-1 rounded-full bg-light-surface border border-light-outline-variant"
              >
                {(
                  [
                    { key: 'resumen', label: 'Resumen', icon: 'dashboard' as AppIconName },
                    { key: 'moderacion', label: 'Moderación', icon: 'photo_library' as AppIconName },
                    { key: 'contenidos', label: 'Contenidos', icon: 'edit_note' as AppIconName },
                    { key: 'configuracion', label: 'Configuración', icon: 'tune' as AppIconName },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant hover:text-light-primary'
                      }`}
                    >
                      <AppIcon name={tab.icon} className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {panelError && (
              <div
                role="alert"
                className="rounded-xl bg-light-error-container/50 border border-light-error/30 px-4 py-3 font-body text-body-sm text-light-error"
              >
                {panelError}
              </div>
            )}

            {/* TAB 1: RESUMEN */}
            {activeTab === 'resumen' && (
              <section className="flex flex-col gap-gutter-lg">
                {dashboardLoading && !dashboard ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-28 rounded-xl bg-light-secondary-container/60 animate-pulse" />
                    ))}
                  </div>
                ) : dashboard ? (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm md:gap-gutter-md">
                      <div className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Total fotografías
                        </span>
                        <span className="font-headline text-headline-lg text-light-primary">
                          {dashboard.totalPhotos}
                        </span>
                      </div>
                      <div className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Publicadas
                        </span>
                        <span className="font-headline text-headline-lg text-light-primary">
                          {dashboard.approvedPhotos}
                        </span>
                      </div>
                      <div className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Pendientes
                        </span>
                        <span className="font-headline text-headline-lg text-gold-text">
                          {dashboard.pendingPhotos}
                        </span>
                      </div>
                      <div className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Uso en Google Drive
                        </span>
                        <span className="font-headline text-title-lg md:text-headline-lg text-light-primary">
                          {formatBytes(dashboard.totalStorageBytes)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                      <div className="rounded-xl bg-light-surface border border-light-secondary-container p-gutter-md flex items-center justify-between gap-3">
                        <div>
                          <p className="font-label text-label-md text-light-primary">
                            Privacidad de la galería
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {dashboard.galleryAccessEnabled
                              ? 'Activa: se solicita el código privado.'
                              : 'Abierta: acceso directo mediante el enlace.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('configuracion')}
                          className="px-4 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-sm hover:bg-light-secondary-container transition-colors shrink-0 cursor-pointer"
                        >
                          Ajustar
                        </button>
                      </div>

                      <div className="rounded-xl bg-light-surface border border-light-secondary-container p-gutter-md flex items-center justify-between gap-3">
                        <div>
                          <p className="font-label text-label-md text-light-primary">
                            Moderación de subidas
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {dashboard.autoPublishPhotos
                              ? 'Publicación automática al subir.'
                              : 'Requiere aprobación manual antes de mostrarse.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('moderacion')}
                          className="px-4 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-sm hover:bg-light-secondary-container transition-colors shrink-0 cursor-pointer"
                        >
                          Ver fotos
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
                      <div className="flex items-center justify-between">
                        <h2 className="font-headline text-title-lg text-light-primary">
                          Subidas recientes
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('moderacion')}
                          className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                        >
                          Gestionar todas
                        </button>
                      </div>

                      {dashboard.recentPhotos.length === 0 ? (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Aún no se han recibido fotografías en el álbum.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                          {dashboard.recentPhotos.map((photo) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => setPreviewPhoto(photo)}
                              className="group rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-low text-left cursor-pointer"
                            >
                              <div className="aspect-square overflow-hidden">
                                <AuthorizedImage
                                  src={photo.url}
                                  token={adminToken}
                                  alt={photo.caption || photo.originalFilename}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <div className="p-2 flex flex-col gap-0.5">
                                <span className="font-label text-label-sm text-light-primary truncate">
                                  {photo.guestName}
                                </span>
                                <span className="font-body text-xs text-light-on-surface-variant">
                                  {statusLabel(photo.status)}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </section>
            )}

            {/* TAB 2: MODERACIÓN */}
            {activeTab === 'moderacion' && (
              <section className="flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { key: 'all', label: 'Todas' },
                        { key: 'pending', label: 'Pendientes' },
                        { key: 'approved', label: 'Publicadas' },
                        { key: 'rejected', label: 'Rechazadas' },
                      ] as const
                    ).map((f) => {
                      const active = photoFilter === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setPhotoFilter(f.key)}
                          className={`px-4 py-1.5 rounded-full font-label text-label-md border transition-colors cursor-pointer ${
                            active
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'bg-light-surface text-light-primary border-light-outline-variant hover:bg-light-secondary-container'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {photosTotal} fotografía{photosTotal === 1 ? '' : 's'}
                  </span>
                </div>

                {moderationMessage && (
                  <p
                    role="status"
                    className="rounded-lg bg-light-secondary-container/70 px-4 py-2.5 font-body text-body-sm text-light-primary"
                  >
                    {moderationMessage}
                  </p>
                )}

                {photosLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-md">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="h-64 rounded-xl bg-light-secondary-container/60 animate-pulse" />
                    ))}
                  </div>
                ) : photos.length === 0 ? (
                  <div className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-xl text-center">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      No hay fotografías en esta categoría.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-gutter-md">
                      {photos.map((photo) => {
                        const isBusy = busyPhotoId === photo.id;
                        const confirmingDelete = confirmDeleteId === photo.id;
                        return (
                          <article
                            key={photo.id}
                            className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden flex flex-col"
                          >
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto(photo)}
                              className="relative aspect-[4/3] bg-light-surface-container overflow-hidden cursor-pointer"
                            >
                              <AuthorizedImage
                                src={photo.url}
                                token={adminToken}
                                alt={photo.caption || photo.originalFilename}
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={`absolute top-2 left-2 px-2.5 py-0.5 rounded-full border font-label text-xs ${statusBadgeClasses(
                                  photo.status
                                )}`}
                              >
                                {statusLabel(photo.status)}
                              </span>
                            </button>

                            <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                              <div className="flex flex-col gap-0.5">
                                <p className="font-label text-label-md text-light-primary truncate">
                                  {photo.guestName}
                                </p>
                                {photo.caption ? (
                                  <p className="font-body text-body-sm text-light-on-surface line-clamp-2">
                                    {photo.caption}
                                  </p>
                                ) : (
                                  <p className="font-body text-xs text-light-on-surface-variant truncate">
                                    {photo.originalFilename}
                                  </p>
                                )}
                                <p className="font-body text-xs text-light-on-surface-variant">
                                  {formatBytes(photo.sizeBytes)} · {formatDate(photo.createdAt)}
                                </p>
                              </div>

                              {confirmingDelete ? (
                                <div className="rounded-lg bg-light-error-container/50 p-2.5 flex flex-col gap-2">
                                  <p className="font-label text-xs text-light-error">
                                    ¿Enviar a la papelera de Google Drive y quitar de la galería?
                                  </p>
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleDeletePhoto(photo.id)}
                                      className="flex-1 py-1.5 rounded-full bg-light-error text-white font-label text-xs cursor-pointer disabled:opacity-60"
                                    >
                                      Confirmar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="flex-1 py-1.5 rounded-full bg-light-surface text-light-primary font-label text-xs border border-light-outline-variant cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {photo.status !== 'approved' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleChangePhotoStatus(photo.id, 'approved')}
                                      className="px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-xs hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                    >
                                      Aprobar
                                    </button>
                                  )}
                                  {photo.status !== 'rejected' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleChangePhotoStatus(photo.id, 'rejected')}
                                      className="px-3 py-1.5 rounded-full bg-light-surface-container text-light-primary font-label text-xs hover:bg-light-secondary-container disabled:opacity-50 cursor-pointer"
                                    >
                                      Ocultar
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void downloadAdminPhotoFile(
                                        photo.downloadUrl,
                                        adminToken,
                                        photo.originalFilename
                                      )
                                    }
                                    aria-label={`Descargar ${photo.originalFilename}`}
                                    className="p-1.5 rounded-full bg-light-surface-container text-light-primary hover:bg-light-secondary-container cursor-pointer"
                                  >
                                    <AppIcon name="download" className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteId(photo.id)}
                                    aria-label={`Eliminar ${photo.originalFilename}`}
                                    className="ml-auto p-1.5 rounded-full bg-light-error-container/60 text-light-error hover:bg-light-error-container cursor-pointer disabled:opacity-50"
                                  >
                                    <AppIcon name="delete" className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {photosHasMore && (
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          disabled={loadingMorePhotos}
                          onClick={() =>
                            void loadAdminPhotos(adminToken, photoFilter, photos.length, true)
                          }
                          className="px-6 py-2.5 rounded-full bg-light-secondary-container text-light-primary border border-dorado/40 font-label text-label-md hover:bg-light-secondary cursor-pointer disabled:opacity-60"
                        >
                          {loadingMorePhotos ? 'Cargando más…' : 'Cargar más fotografías'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* TAB 3: CONTENIDOS DE LA INVITACIÓN */}
            {activeTab === 'contenidos' && (
              <section className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md md:p-gutter-lg">
                <form onSubmit={handleSaveContent} className="flex flex-col gap-gutter-md">
                  <div>
                    <h2 className="font-headline text-title-lg text-light-primary">
                      Textos de la invitación
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Modifica el mensaje de los novios y los detalles de la ceremonia y recepción guardados en Google Drive.
                    </p>
                  </div>

                  {!adminConfig ? (
                    <div className="h-48 rounded-lg bg-light-secondary-container/50 animate-pulse" />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                      {contentFields.map((field) => (
                        <div
                          key={field.key}
                          className={`flex flex-col gap-1 ${field.multiline ? 'md:col-span-2' : ''}`}
                        >
                          <label
                            htmlFor={`content-${field.key}`}
                            className="font-label text-label-sm text-light-primary"
                          >
                            {field.label}
                          </label>
                          {field.multiline ? (
                            <textarea
                              id={`content-${field.key}`}
                              rows={3}
                              maxLength={500}
                              value={contentForm[field.key] ?? ''}
                              onChange={(e) =>
                                setContentForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                            />
                          ) : (
                            <input
                              id={`content-${field.key}`}
                              type="text"
                              maxLength={500}
                              value={contentForm[field.key] ?? ''}
                              onChange={(e) =>
                                setContentForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                              }
                              className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {contentFeedback && (
                    <p role="status" className="font-body text-body-sm text-light-primary">
                      {contentFeedback}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingContent || !adminConfig}
                      className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                    >
                      {savingContent ? 'Guardando cambios…' : 'Guardar contenidos'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* TAB 4: CONFIGURACIÓN Y PRIVACIDAD */}
            {activeTab === 'configuracion' && (
              <section className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md md:p-gutter-lg">
                <form onSubmit={handleSaveSettings} className="flex flex-col gap-gutter-md">
                  <div>
                    <h2 className="font-headline text-title-lg text-light-primary">
                      Configuración general y privacidad
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Controla el acceso privado a la galería, el modo de publicación y los límites de subida hacia Google Drive.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="cfg-whatsapp" className="font-label text-label-sm text-light-primary">
                        Número oficial de WhatsApp (solo dígitos con código de país)
                      </label>
                      <input
                        id="cfg-whatsapp"
                        type="text"
                        value={settingsForm.whatsappNumber}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                        }
                        className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="cfg-max-size" className="font-label text-label-sm text-light-primary">
                        Tamaño máximo por foto (MB, 1–20)
                      </label>
                      <input
                        id="cfg-max-size"
                        type="number"
                        min={1}
                        max={20}
                        value={settingsForm.maxFileSizeMb}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            maxFileSizeMb: Math.max(1, Math.min(20, Number(e.target.value) || 20)),
                          }))
                        }
                        className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="cfg-max-batch" className="font-label text-label-sm text-light-primary">
                        Máximo de fotos por envío (1–20)
                      </label>
                      <input
                        id="cfg-max-batch"
                        type="number"
                        min={1}
                        max={20}
                        value={settingsForm.maxFilesPerUpload}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            maxFilesPerUpload: Number(e.target.value) || 10,
                          }))
                        }
                        className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="cfg-max-session" className="font-label text-label-sm text-light-primary">
                        Cuota máxima por invitado/sesión (1–100)
                      </label>
                      <input
                        id="cfg-max-session"
                        type="number"
                        min={1}
                        max={100}
                        value={settingsForm.maxUploadsPerSession}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            maxUploadsPerSession: Number(e.target.value) || 30,
                          }))
                        }
                        className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline text-light-on-surface font-body text-body-sm focus:outline-none focus:border-light-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 pt-2">
                    <label className="flex items-start gap-3 p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.galleryAccessEnabled}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            galleryAccessEnabled: e.target.checked,
                          }))
                        }
                        className="mt-1 accent-light-primary"
                      />
                      <div>
                        <span className="font-label text-label-md text-light-primary block">
                          Proteger galería con código privado de acceso
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Cuando está activo, los invitados deben introducir el código de la boda para ver o subir fotos.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.autoPublishPhotos}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            autoPublishPhotos: e.target.checked,
                          }))
                        }
                        className="mt-1 accent-light-primary"
                      />
                      <div>
                        <span className="font-label text-label-md text-light-primary block">
                          Publicación automática de fotografías
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Si se desactiva, cada nueva foto quedará en estado Pendiente hasta aprobarla en este panel.
                        </span>
                      </div>
                    </label>
                  </div>

                  <p className="font-body text-xs text-light-on-surface-variant bg-light-surface-container-low rounded-lg px-3.5 py-2.5">
                    Nota de seguridad: los códigos secretos (`ADMIN_PASSCODE`, `GALLERY_ACCESS_CODE`, `SESSION_SECRET` y `DRIVE_FOLDER_ID`) se administran exclusivamente en Google Apps Script dentro de Configuración del proyecto → Propiedades del script.
                  </p>

                  {settingsFeedback && (
                    <p role="status" className="font-body text-body-sm text-light-primary">
                      {settingsFeedback}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                    >
                      {savingSettings ? 'Guardando configuración…' : 'Guardar configuración'}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </>
        )}
      </main>

      {/* Vista ampliada segura con Authorization Bearer */}
      {previewPhoto && adminToken && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-negro-suave/70 backdrop-blur-xs"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="rounded-xl bg-light-surface border border-dorado/40 p-gutter-md md:p-gutter-lg max-w-2xl w-full shadow-xl flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 id="admin-preview-title" className="font-headline text-title-lg text-light-primary truncate">
                  {previewPhoto.caption || previewPhoto.originalFilename}
                </h3>
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  {previewPhoto.guestName} · {statusLabel(previewPhoto.status)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="Cerrar vista previa"
                className="w-9 h-9 rounded-full bg-light-surface-container text-light-primary flex items-center justify-center cursor-pointer"
              >
                <AppIcon name="close" className="w-[18px] h-[18px]" />
              </button>
            </header>

            <div className="rounded-lg overflow-hidden bg-light-surface-container flex items-center justify-center max-h-[60vh]">
              <AuthorizedImage
                src={previewPhoto.url}
                token={adminToken}
                alt={previewPhoto.caption || previewPhoto.originalFilename}
                className="w-full max-h-[60vh] object-contain"
              />
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {previewPhoto.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyPhotoId === previewPhoto.id}
                    onClick={() => void handleChangePhotoStatus(previewPhoto.id, 'approved')}
                    className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                  >
                    Aprobar
                  </button>
                )}
                {previewPhoto.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyPhotoId === previewPhoto.id}
                    onClick={() => void handleChangePhotoStatus(previewPhoto.id, 'rejected')}
                    className="px-4 py-2 rounded-full bg-light-surface-container text-light-primary font-label text-label-md cursor-pointer"
                  >
                    Ocultar
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  void downloadAdminPhotoFile(
                    previewPhoto.downloadUrl,
                    adminToken,
                    previewPhoto.originalFilename
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-secondary-container text-light-primary font-label text-label-md cursor-pointer"
              >
                <AppIcon name="download" className="w-4 h-4" />
                <span>Descargar original</span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
