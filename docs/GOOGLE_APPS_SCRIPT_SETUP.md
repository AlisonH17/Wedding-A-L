# Configuración con Google Apps Script y Google Drive

La aplicación web de la boda de **Alison & Luis** es 100% estática en el frontend (todas las imágenes y fuentes tipográficas están guardadas localmente en `public/assets/`) y utiliza **Google Apps Script + tu Google Drive** como API backend segura para validar, moderar y almacenar las fotos de los invitados (sin servidor Go ni Cloudflare).

## 1. Crear el proyecto en Google Apps Script
1. Abre [https://script.google.com](https://script.google.com) con tu cuenta de Google (`alisonhidalgoguerra@gmail.com` o la cuenta donde quieras guardar las fotos).
2. Haz clic en **Nuevo proyecto**.
3. Borra el contenido inicial de `Code.gs` y pega el código completo de `google-apps-script/Code.gs`.
4. Guarda el proyecto (por ejemplo, `Boda Alison y Luis Backend`).

## 2. Configurar propiedades privadas del script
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

## 4. Validaciones de seguridad integradas en la API (`Code.gs`)
- **Tamaño máximo estricto:** hasta **20 MB** por imagen (validado antes y después de decodificar Base64).
- **Bloqueo de archivos maliciosos:** rechaza rutas inválidas, extensiones ejecutables/scripts y dobles extensiones (por ejemplo `.php.jpg`, `.js.png`, `.svg`, `.html`, `.exe`, `.sh`, `.zip`, `.pdf`).
- **Inspección binaria real y estructura:** verifica la firma real y la estructura interna de **JPEG**, **PNG** y **WEBP**, bloquea cabeceras ejecutables (`MZ`, `ELF`, `PK`, `%PDF`, `<svg`, `<?php`, `#!`), detecta datos anexados después del final de la imagen (archivos políglota) y escanea metadatos en busca de código/scripts maliciosos.
- **Almacenamiento seguro en Google Drive:** guarda cada imagen con un nombre UUID y el tipo MIME verificado en servidor (nunca los datos del cliente), manteniendo los archivos en privado dentro de tu carpeta.
- **Desbloqueo por fecha y sesiones:** verifica en servidor el desbloqueo automático del **23 de diciembre de 2026** (00:00 hora de La Habana), cuotas por sesión y tokens firmados.

## 5. Conectar la web con Google Apps Script
Crea o actualiza tu archivo `.env` local (basado en `.env.example`):

```env
VITE_APPS_SCRIPT_URL="https://script.google.com/macros/s/TU_ID_DE_IMPLEMENTACION/exec"
```

Luego compila normalmente con:

```bash
npm run build
```

Puedes alojar la carpeta `dist/` en cualquier hosting estático (GitHub Pages, Netlify, Vercel, Firebase Hosting, etc.) sin necesidad de servidores adicionales.
