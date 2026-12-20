# Contratos API — Boda de Alison y Luis (Google Apps Script + Google Drive)

Todos los tipos de petición y respuesta están definidos en `src/types/api.ts`, e implementados en `google-apps-script/Code.gs`.
Cada respuesta devuelve el sobre JSON `{ status, body }` para compatibilidad completa con `ContentService` de Google Apps Script.

## 1. Consultas (`GET ?action=...`)
- `health` → Verifica conexión con el servicio de Apps Script y la carpeta de Google Drive.
- `public_config` → Devuelve `PublicSiteConfigResponse` (WhatsApp `5356588022`, textos editables, límites —20 MB por defecto— y estado de desbloqueo por fecha `2026-12-23T00:00:00-05:00`).
- `gallery_photos` → Lista las fotografías aprobadas paginadas desde el día de la boda. Requiere `token` cuando la privacidad está activa.
- `gallery_media` → Devuelve el binario en Base64 (`mimeType`, `originalFilename`, `base64`) de una fotografía aprobada almacenada en Google Drive.
- `admin_bootstrap_status` → Indica si el panel requiere crear la clave administrativa inicial.
- `admin_dashboard` → Devuelve métricas (total, aprobadas, pendientes, rechazadas, espacio usado en Google Drive) y últimas subidas.
- `admin_photos` → Lista fotografías filtrables por estado (`all | pending | approved | rejected`).
- `admin_config` → Devuelve configuraciones y contenidos editables.
- `admin_media` → Sirve al administrador cualquier fotografía desde Google Drive.

## 2. Mutaciones (`POST` con `Content-Type: text/plain;charset=utf-8` y `{ action, ... }`)
- `gallery_verify` → Valida `GALLERY_ACCESS_CODE` (Propiedades del script) sin cuentas de usuario y emite un token temporal firmado.
- `gallery_upload` → Valida fecha de boda, token, cuota, nombre sin dobles extensiones, Base64 estricto, tamaño máximo de **20 MB** (antes y después de decodificar), firma binaria real, estructura interna JPEG/PNG/WEBP, ausencia de payloads anexados (políglotas) y escaneo de metadatos contra código malicioso; guarda el archivo en Google Drive en privado con nombre UUID y MIME verificado.
- `admin_bootstrap` → Crea de forma atómica la clave administrativa inicial con hash HMAC iterado y abre sesión.
- `admin_login` / `admin_logout` → Inicia y cierra sesión administrativa mediante token en memoria.
- `admin_update_photo_status` → Cambia estado de una foto (`approved | pending | rejected`).
- `admin_delete_photo` → Envía el archivo a la papelera de Google Drive y elimina su registro.
- `admin_update_content` → Actualiza los textos editables de la invitación.
- `admin_update_settings` → Actualiza configuraciones generales y límites de subida (1–20 MB).
