# Configuración con Google Apps Script y Google Drive

La aplicación web de la boda de **Alison & Luis** es 100% estática en el frontend (todas las imágenes y fuentes tipográficas están guardadas localmente en `public/assets/`) y utiliza **Google Apps Script + tu Google Drive** como backend para almacenar las fotos de los invitados, los textos editables y las configuraciones del panel administrativo.

## 1. Crear el proyecto en Google Apps Script
1. Abre [https://script.google.com](https://script.google.com) con tu cuenta de Google (`alisonhidalgoguerra@gmail.com` o la cuenta donde quieras guardar las fotos).
2. Haz clic en **Nuevo proyecto**.
3. Borra el contenido inicial de `Code.gs` y pega el código completo de `google-apps-script/Code.gs`.
4. Guarda el proyecto (por ejemplo, `Boda Alison y Luis Backend`).

## 2. Configurar propiedades privadas del script (recomendado)
En Google Apps Script ve a **Configuración del proyecto** (icono de engranaje) -> **Propiedades del script**:
- `GALLERY_ACCESS_CODE`: Código privado que compartirás con los invitados el día de la boda (necesario cuando la privacidad de la galería está activada).
- `ADMIN_PASSCODE` *(opcional)*: Tu clave administrativa fija. Si no la agregas aquí, el panel `/#admin` te permitirá crear la clave inicial la primera vez que entres.
- `DRIVE_FOLDER_ID` *(opcional)*: ID de la carpeta de Google Drive donde quieres guardar las fotos. Si lo dejas vacío, el script creará automáticamente la carpeta **"Boda Alison & Luis - Fotos"** en tu Google Drive.

## 3. Publicar como Aplicación Web
1. Haz clic en **Implementar -> Nueva implementación**.
2. Selecciona tipo **Aplicación web**.
3. Configura:
   - **Ejecutar como:** `Yo`
   - **Quién tiene acceso:** `Cualquier usuario`
4. Autoriza los permisos de Google Drive la primera vez.
5. Copia la URL terminada en `/exec`.

## 4. Conectar la web con Google Apps Script
Crea o actualiza tu archivo `.env` local (basado en `.env.example`):

```env
VITE_APPS_SCRIPT_URL="https://script.google.com/macros/s/TU_ID_DE_IMPLEMENTACION/exec"
```

Luego compila normalmente con:

```bash
npm run build
```

Puedes alojar la carpeta `dist/` en cualquier hosting estático (GitHub Pages, Netlify, Vercel, Firebase Hosting, etc.) sin necesidad de servidores adicionales.
