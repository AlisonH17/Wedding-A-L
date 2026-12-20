/**
 * Backend en Google Apps Script + Google Drive para la boda de Alison & Luis (23 de diciembre de 2026)
 *
 * Despliegue:
 * 1. Crea un proyecto en https://script.google.com y pega este archivo en Code.gs.
 * 2. (Opcional) En Configuración del proyecto -> Propiedades del script, agrega:
 *    - DRIVE_FOLDER_ID: ID de tu carpeta de Google Drive (si no la pones, se crea automáticamente).
 *    - GALLERY_ACCESS_CODE: Código privado para invitados cuando la galería esté protegida.
 *    - ADMIN_PASSCODE: Clave administrativa fija (si no la pones, se configura en el primer inicio).
 * 3. Implementar -> Nueva implementación -> Aplicación web:
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier usuario
 * 4. Copia la URL /exec generada en VITE_APPS_SCRIPT_URL dentro de tu .env local.
 */

const GALLERY_UNLOCK_ISO_HAVANA = '2026-12-23T00:00:00-05:00';
const GALLERY_UNLOCK_TIMESTAMP_MS = Date.parse(GALLERY_UNLOCK_ISO_HAVANA);
const DB_FILENAME = '_boda_alison_luis_db.json';
const DRIVE_FOLDER_DEFAULT_NAME = 'Boda Alison & Luis - Fotos';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GALLERY_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const HARD_MAX_FILE_SIZE_MB = 20;
const HARD_MAX_FILE_SIZE_BYTES = HARD_MAX_FILE_SIZE_MB * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 16384;
const MAX_JPEG_TRAILING_BYTES = 64;

function getDefaultContent() {
  return {
    couple_names: 'Alison & Luis',
    hero_subtitle: 'Te invitamos a celebrar',
    hero_script_title: 'Nuestra Boda',
    hero_closing_note: 'Es un día muy especial, esperamos contar con su presencia.',
    couple_message_quote:
      'Hay momentos que se convierten en recuerdos para toda la vida. Nos haría muy felices compartir este día tan especial contigo.',
    ceremony_venue: 'Palacio de los Matrimonios del Vedado',
    ceremony_address: 'Calle 25 entre M y N, Vedado',
    ceremony_time: '1:00 p. m.',
    reception_venue: 'Asociación Culinaria de La Habana - Casa del Chef',
    reception_address: 'Calle Xifré entre Estrella y Maloja, Centro Habana',
    reception_time: '2:00 p. m.',
  };
}

function getDefaultSettings() {
  return {
    whatsapp_number: '5356588022',
    gallery_access_enabled: 'true',
    auto_publish_photos: 'true',
    max_file_size_mb: '20',
    max_files_per_upload: '10',
    max_uploads_per_session: '30',
  };
}

function getDefaultDb() {
  return {
    settings: getDefaultSettings(),
    siteContent: getDefaultContent(),
    photos: [],
    adminSessions: {},
    rateLimits: {},
    adminPasscodeHash: '',
    adminPasscodeSalt: '',
  };
}

function jsonEnvelope(status, body) {
  return ContentService.createTextOutput(JSON.stringify({ status: status, body: body })).setMimeType(
    ContentService.MimeType.JSON
  );
}

function isGalleryOpenByWeddingDate() {
  return Date.now() >= GALLERY_UNLOCK_TIMESTAMP_MS;
}

function galleryLockedErrorBody() {
  return {
    error:
      'La galería de fotos aún no está disponible. Se desbloqueará automáticamente el día de la boda (23 de diciembre de 2026).',
    code: 'GALLERY_LOCKED_UNTIL_WEDDING',
  };
}

function getOrCreateDriveFolder() {
  var props = PropertiesService.getScriptProperties();
  var folderId = (props.getProperty('DRIVE_FOLDER_ID') || '').trim();
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (err) {
      // Si el ID es inválido o fue eliminado, crear una carpeta nueva
    }
  }
  var existing = DriveApp.getFoldersByName(DRIVE_FOLDER_DEFAULT_NAME);
  var folder = existing.hasNext() ? existing.next() : DriveApp.createFolder(DRIVE_FOLDER_DEFAULT_NAME);
  props.setProperty('DRIVE_FOLDER_ID', folder.getId());
  return folder;
}

function getOrCreateSessionSecret() {
  var props = PropertiesService.getScriptProperties();
  var secret = (props.getProperty('SESSION_SECRET') || '').trim();
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('SESSION_SECRET', secret);
  }
  return secret;
}

function loadDb(folder) {
  var files = folder.getFilesByName(DB_FILENAME);
  if (!files.hasNext()) {
    var fresh = getDefaultDb();
    folder.createFile(DB_FILENAME, JSON.stringify(fresh), MimeType.PLAIN_TEXT);
    return fresh;
  }
  var file = files.next();
  try {
    var parsed = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
    var base = getDefaultDb();
    parsed.settings = Object.assign({}, base.settings, parsed.settings || {});
    parsed.siteContent = Object.assign({}, base.siteContent, parsed.siteContent || {});
    parsed.photos = Array.isArray(parsed.photos) ? parsed.photos : [];
    parsed.adminSessions = parsed.adminSessions || {};
    parsed.rateLimits = parsed.rateLimits || {};
    parsed.adminPasscodeHash = parsed.adminPasscodeHash || '';
    parsed.adminPasscodeSalt = parsed.adminPasscodeSalt || '';
    return parsed;
  } catch (err) {
    return getDefaultDb();
  }
}

function saveDb(folder, db) {
  var files = folder.getFilesByName(DB_FILENAME);
  var payload = JSON.stringify(db);
  if (files.hasNext()) {
    files.next().setContent(payload);
  } else {
    folder.createFile(DB_FILENAME, payload, MimeType.PLAIN_TEXT);
  }
}

function bytesToHex(bytes) {
  var out = [];
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] & 0xff;
    out.push((b < 16 ? '0' : '') + b.toString(16));
  }
  return out.join('');
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  var len = Math.max(a.length, b.length);
  var diff = a.length === b.length ? 0 : 1;
  for (var i = 0; i < len; i++) {
    var ca = i < a.length ? a.charCodeAt(i) : 0;
    var cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function hashPasscode(passcode, saltHex) {
  var key = saltHex + ':' + passcode;
  var current = Utilities.computeHmacSha256Signature(key, 'boda-alison-luis-auth-v1');
  for (var i = 0; i < 200; i++) {
    current = Utilities.computeHmacSha256Signature(bytesToHex(current), saltHex);
  }
  return bytesToHex(current);
}

function signGalleryToken(clientFingerprint) {
  var secret = getOrCreateSessionSecret();
  var exp = Date.now() + GALLERY_TOKEN_TTL_MS;
  var payload = (clientFingerprint || 'guest') + '.' + String(exp);
  var sig = bytesToHex(Utilities.computeHmacSha256Signature(payload, secret));
  return {
    token: payload + '.' + sig,
    expiresAt: new Date(exp).toISOString(),
  };
}

function verifyGalleryToken(token) {
  if (!token || typeof token !== 'string') return false;
  var parts = token.split('.');
  if (parts.length !== 3) return false;
  var exp = Number(parts[1]);
  if (!isFinite(exp) || Date.now() > exp) return false;
  var secret = getOrCreateSessionSecret();
  var expectedSig = bytesToHex(
    Utilities.computeHmacSha256Signature(parts[0] + '.' + parts[1], secret)
  );
  return timingSafeEqual(parts[2], expectedSig);
}

function checkRateLimit(db, key, maxHits, windowMs) {
  var now = Date.now();
  var entry = db.rateLimits[key];
  if (!entry || now - entry.windowStart > windowMs) {
    db.rateLimits[key] = { count: 1, windowStart: now };
    return true;
  }
  if (entry.count >= maxHits) {
    return false;
  }
  entry.count += 1;
  return true;
}

var DANGEROUS_EXTENSIONS = {
  php: 1, phtml: 1, php5: 1, phar: 1,
  js: 1, mjs: 1, cjs: 1, jsx: 1, ts: 1, tsx: 1,
  html: 1, htm: 1, xhtml: 1, shtml: 1,
  svg: 1, svgz: 1, xml: 1, xsl: 1,
  exe: 1, dll: 1, msi: 1, scr: 1, com: 1, pif: 1,
  bat: 1, cmd: 1, sh: 1, bash: 1, zsh: 1, ps1: 1, psm1: 1,
  vbs: 1, vbe: 1, wsf: 1, hta: 1,
  jar: 1, java: 1, class: 1,
  py: 1, pyc: 1, rb: 1, pl: 1, go: 1,
  asp: 1, aspx: 1, jsp: 1, cgi: 1,
  zip: 1, rar: 1, '7z': 1, tar: 1, gz: 1,
  pdf: 1, doc: 1, docx: 1, docm: 1, xls: 1, xlsm: 1, pptm: 1,
  apk: 1, elf: 1, bin: 1, iso: 1, lnk: 1,
};

var ALLOWED_IMAGE_EXTENSIONS = {
  jpg: 1,
  jpeg: 1,
  png: 1,
  webp: 1,
};

var MALICIOUS_PAYLOAD_REGEX =
  /<script\b|javascript:|vbscript:|data:text\/html|data:image\/svg|<\?php|<\?=|\beval\s*\(|\bFunction\s*\(|\bexec\s*\(|\bsystem\s*\(|\bshell_exec\s*\(|\bpassthru\s*\(|document\.cookie|document\.write|window\.location|onerror\s*=|onload\s*=|onclick\s*=|<iframe\b|<object\b|<embed\b|<svg\b|<foreignobject\b|powershell|cmd\.exe|\/bin\/sh|\/bin\/bash|#!/i;

function sanitizePlainText(value, maxLen) {
  var cleaned = String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim();
  // Neutralizar posible inyección de fórmulas si se exportan metadatos a hojas de cálculo
  if (cleaned && /^[=+\-@\t\r]/.test(cleaned)) {
    cleaned = "'" + cleaned;
  }
  return cleaned.slice(0, maxLen);
}

function sanitizeFilename(name) {
  var clean = String(name || 'recuerdo.jpg')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\.\.+/g, '.')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^[-.+_]+/, '')
    .slice(0, 120);
  if (clean && /^[=+\-@]/.test(clean)) {
    clean = '_' + clean.slice(1);
  }
  return clean || 'recuerdo.jpg';
}

function validateImageFilename(rawName) {
  var original = String(rawName || '').trim();
  if (!original) {
    return { valid: false, reason: 'Nombre de archivo inválido.' };
  }
  if (/[\u0000-\u001F\u007F]/.test(original)) {
    return { valid: false, reason: 'El nombre del archivo contiene caracteres no permitidos.' };
  }
  if (original.indexOf('..') !== -1 || /[\\/]/.test(original)) {
    return { valid: false, reason: 'Ruta de archivo no permitida.' };
  }
  var safeName = sanitizeFilename(original);
  var segments = safeName.toLowerCase().split('.');
  if (segments.length < 2) {
    return { valid: false, reason: 'El archivo debe tener extensión .jpg, .jpeg, .png o .webp.' };
  }
  var finalExt = segments[segments.length - 1];
  if (!ALLOWED_IMAGE_EXTENSIONS[finalExt]) {
    return { valid: false, reason: 'Extensión no permitida. Solo se aceptan JPG, JPEG, PNG o WEBP.' };
  }
  // Bloquear dobles extensiones maliciosas como foto.php.jpg o script.js.png
  for (var i = 1; i < segments.length - 1; i++) {
    if (DANGEROUS_EXTENSIONS[segments[i]]) {
      return {
        valid: false,
        reason: 'Archivo rechazado por contener una extensión ejecutable o de script.',
      };
    }
  }
  return { valid: true, safeName: safeName, extension: finalExt };
}

function isValidBase64String(str) {
  if (typeof str !== 'string' || str.length === 0) return false;
  if (str.length % 4 !== 0) return false;
  var eqIndex = str.indexOf('=');
  if (eqIndex !== -1 && eqIndex < str.length - 2) return false;
  // Validar por bloques de 32 KB para evitar picos de memoria en archivos de hasta 20 MB
  var chunkSize = 32768;
  var invalidCharRegex = /[^A-Za-z0-9+/=]/;
  for (var i = 0; i < str.length; i += chunkSize) {
    if (invalidCharRegex.test(str.slice(i, i + chunkSize))) {
      return false;
    }
  }
  return true;
}

function readUint16BE(bytes, offset) {
  return ((bytes[offset] & 0xff) << 8) | (bytes[offset + 1] & 0xff);
}

function readUint32BE(bytes, offset) {
  return (
    ((bytes[offset] & 0xff) * 16777216) +
    ((bytes[offset + 1] & 0xff) << 16) +
    ((bytes[offset + 2] & 0xff) << 8) +
    (bytes[offset + 3] & 0xff)
  );
}

function readUint32LE(bytes, offset) {
  return (
    (bytes[offset] & 0xff) +
    ((bytes[offset + 1] & 0xff) << 8) +
    ((bytes[offset + 2] & 0xff) << 16) +
    ((bytes[offset + 3] & 0xff) * 16777216)
  );
}

function bytesSliceToAscii(bytes, start, end) {
  var safeEnd = Math.min(bytes.length, end);
  var parts = [];
  var batch = [];
  for (var i = Math.max(0, start); i < safeEnd; i++) {
    var b = bytes[i] & 0xff;
    batch.push(b >= 32 && b <= 126 ? b : 32);
    if (batch.length >= 2048) {
      parts.push(String.fromCharCode.apply(null, batch));
      batch = [];
    }
  }
  if (batch.length > 0) {
    parts.push(String.fromCharCode.apply(null, batch));
  }
  return parts.join('');
}

function bytesSliceToExactAscii(bytes, start, end) {
  var chars = [];
  for (var i = start; i < end && i < bytes.length; i++) {
    chars.push(String.fromCharCode(bytes[i] & 0xff));
  }
  return chars.join('');
}

function containsMaliciousPayload(bytes, start, end) {
  if (end <= start) return false;
  var maxScan = Math.min(bytes.length, end);
  // Escanear con solapamiento de 128 bytes entre ventanas para evitar partir firmas maliciosas
  var windowSize = 32768;
  var overlap = 128;
  for (var pos = Math.max(0, start); pos < maxScan; pos += windowSize - overlap) {
    var chunkEnd = Math.min(maxScan, pos + windowSize);
    var ascii = bytesSliceToAscii(bytes, pos, chunkEnd);
    if (MALICIOUS_PAYLOAD_REGEX.test(ascii)) {
      return true;
    }
    if (chunkEnd >= maxScan) break;
  }
  return false;
}

function hasForbiddenExecutableHeader(bytes) {
  if (bytes.length < 4) return false;
  var b0 = bytes[0] & 0xff;
  var b1 = bytes[1] & 0xff;
  var b2 = bytes[2] & 0xff;
  var b3 = bytes[3] & 0xff;
  // MZ (Windows PE/EXE/DLL)
  if (b0 === 0x4d && b1 === 0x5a) return true;
  // ELF (Linux executable)
  if (b0 === 0x7f && b1 === 0x45 && b2 === 0x4c && b3 === 0x46) return true;
  // ZIP / JAR / DOCX / APK
  if (b0 === 0x50 && b1 === 0x4b && (b2 === 0x03 || b2 === 0x05 || b2 === 0x07)) return true;
  // PDF
  if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) return true;
  // RAR
  if (b0 === 0x52 && b1 === 0x61 && b2 === 0x72 && b3 === 0x21) return true;
  // 7z
  if (b0 === 0x37 && b1 === 0x7a && b2 === 0xbc && b3 === 0xaf) return true;
  // Shebang (#!)
  if (b0 === 0x23 && b1 === 0x21) return true;
  // HTML / SVG / XML / PHP al inicio del archivo
  var headAscii = bytesSliceToAscii(bytes, 0, Math.min(bytes.length, 256)).trim().toLowerCase();
  if (
    headAscii.indexOf('<svg') === 0 ||
    headAscii.indexOf('<!doctype') === 0 ||
    headAscii.indexOf('<html') === 0 ||
    headAscii.indexOf('<script') === 0 ||
    headAscii.indexOf('<?php') === 0 ||
    headAscii.indexOf('<?xml') === 0
  ) {
    return true;
  }
  return false;
}

function validateJpegStructure(bytes) {
  var len = bytes.length;
  if (len < 16) return { valid: false, reason: 'El archivo JPEG está incompleto.' };
  var fourthByte = bytes[3] & 0xff;
  // Marcadores iniciales válidos de JPEG
  var validStartMarker =
    (fourthByte >= 0xe0 && fourthByte <= 0xef) ||
    fourthByte === 0xdb ||
    (fourthByte >= 0xc0 && fourthByte <= 0xc3) ||
    fourthByte === 0xc4 ||
    fourthByte === 0xdd ||
    fourthByte === 0xfe;
  if (!validStartMarker) {
    return { valid: false, reason: 'Encabezado JPEG no válido.' };
  }

  // Recorrer segmentos previos al Start of Scan (FF DA) para inspeccionar metadatos EXIF/APP/COM
  var pos = 2;
  var foundSos = false;
  var safetySteps = 0;
  while (pos + 4 < len && safetySteps < 2000) {
    safetySteps++;
    if ((bytes[pos] & 0xff) !== 0xff) {
      return { valid: false, reason: 'Estructura JPEG corrupta o manipulada.' };
    }
    while (pos < len && (bytes[pos] & 0xff) === 0xff) pos++;
    if (pos >= len) break;
    var marker = bytes[pos] & 0xff;
    pos++;
    if (marker === 0xda) {
      foundSos = true;
      break;
    }
    if (marker === 0xd9) {
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      continue;
    }
    if (pos + 2 > len) {
      return { valid: false, reason: 'Segmento JPEG truncado.' };
    }
    var segLen = readUint16BE(bytes, pos);
    if (segLen < 2 || pos + segLen > len) {
      return { valid: false, reason: 'Longitud de segmento JPEG inválida.' };
    }
    // Inspeccionar segmentos de texto/comentarios/EXIF en busca de scripts o código incrustado
    if (marker === 0xfe || (marker >= 0xe0 && marker <= 0xef)) {
      if (containsMaliciousPayload(bytes, pos + 2, pos + segLen)) {
        return {
          valid: false,
          reason: 'Se detectó contenido potencialmente malicioso en los metadatos de la imagen.',
        };
      }
    }
    pos += segLen;
  }

  if (!foundSos) {
    return { valid: false, reason: 'El archivo JPEG no contiene datos de imagen válidos.' };
  }

  // Verificar marcador final EOI (FF D9) y bloquear archivos políglota con datos anexados al final
  var eoiIndex = -1;
  var searchStart = Math.max(pos, len - 65536);
  for (var i = len - 2; i >= searchStart; i--) {
    if ((bytes[i] & 0xff) === 0xff && (bytes[i + 1] & 0xff) === 0xd9) {
      eoiIndex = i;
      break;
    }
  }
  if (eoiIndex === -1) {
    return { valid: false, reason: 'El archivo JPEG está truncado o contiene datos anexados sospechosos.' };
  }
  var trailingStart = eoiIndex + 2;
  var trailingLen = len - trailingStart;
  if (trailingLen > MAX_JPEG_TRAILING_BYTES) {
    return {
      valid: false,
      reason: 'Archivo rechazado por contener datos adicionales ocultos después del final de la imagen.',
    };
  }
  if (trailingLen > 0 && containsMaliciousPayload(bytes, trailingStart, len)) {
    return {
      valid: false,
      reason: 'Archivo rechazado por contener código sospechoso al final del archivo.',
    };
  }

  return { valid: true };
}

function validatePngStructure(bytes) {
  var len = bytes.length;
  if (len < 33) return { valid: false, reason: 'El archivo PNG está incompleto.' };

  var pos = 8;
  var chunkCount = 0;
  var hasIhdr = false;
  var hasIdat = false;
  var hasIend = false;

  while (pos + 12 <= len && chunkCount < 20000) {
    chunkCount++;
    var chunkLen = readUint32BE(bytes, pos);
    var chunkType = bytesSliceToExactAscii(bytes, pos + 4, pos + 8);
    var dataStart = pos + 8;
    var dataEnd = dataStart + chunkLen;
    var nextPos = dataEnd + 4; // +4 bytes CRC

    if (chunkLen < 0 || nextPos > len) {
      return { valid: false, reason: 'Estructura PNG inválida o truncada.' };
    }

    if (chunkCount === 1) {
      if (chunkType !== 'IHDR' || chunkLen !== 13) {
        return { valid: false, reason: 'Encabezado IHDR de PNG no válido.' };
      }
      var width = readUint32BE(bytes, dataStart);
      var height = readUint32BE(bytes, dataStart + 4);
      if (width < 1 || height < 1 || width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        return { valid: false, reason: 'Dimensiones de imagen PNG no válidas.' };
      }
      hasIhdr = true;
    }

    if (chunkType === 'IDAT') {
      hasIdat = true;
    } else if (
      chunkType === 'tEXt' ||
      chunkType === 'iTXt' ||
      chunkType === 'zTXt' ||
      chunkType === 'eXIf'
    ) {
      if (containsMaliciousPayload(bytes, dataStart, dataEnd)) {
        return {
          valid: false,
          reason: 'Se detectó código potencialmente malicioso en los metadatos PNG.',
        };
      }
    } else if (chunkType === 'IEND') {
      if (chunkLen !== 0) {
        return { valid: false, reason: 'Marcador final IEND de PNG inválido.' };
      }
      hasIend = true;
      pos = nextPos;
      break;
    }

    pos = nextPos;
  }

  if (!hasIhdr || !hasIdat || !hasIend) {
    return { valid: false, reason: 'El archivo PNG está dañado o incompleto.' };
  }
  if (pos !== len) {
    return {
      valid: false,
      reason: 'Archivo rechazado por contener datos ocultos anexados después del final de la imagen PNG.',
    };
  }
  return { valid: true };
}

function validateWebpStructure(bytes) {
  var len = bytes.length;
  if (len < 20) return { valid: false, reason: 'El archivo WEBP está incompleto.' };
  var riffSize = readUint32LE(bytes, 4);
  if (riffSize + 8 !== len) {
    return {
      valid: false,
      reason: 'El tamaño interno del archivo WEBP no coincide (posible archivo manipulado).',
    };
  }

  var pos = 12;
  var hasImageChunk = false;
  var steps = 0;
  while (pos + 8 <= len && steps < 1000) {
    steps++;
    var subType = bytesSliceToExactAscii(bytes, pos, pos + 4);
    var subSize = readUint32LE(bytes, pos + 4);
    var dataStart = pos + 8;
    var dataEnd = dataStart + subSize;
    var paddedNext = dataEnd + (subSize % 2);
    if (subSize < 0 || dataEnd > len || paddedNext > len) {
      return { valid: false, reason: 'Bloque interno de WEBP inválido.' };
    }
    if (subType === 'VP8 ' || subType === 'VP8L' || subType === 'VP8X') {
      hasImageChunk = true;
    }
    if (subType === 'EXIF' || subType === 'XMP ') {
      if (containsMaliciousPayload(bytes, dataStart, dataEnd)) {
        return {
          valid: false,
          reason: 'Se detectó código potencialmente malicioso en los metadatos WEBP.',
        };
      }
    }
    pos = paddedNext;
  }

  if (!hasImageChunk || pos !== len) {
    return { valid: false, reason: 'El archivo WEBP no es una imagen válida o tiene datos anexados.' };
  }
  return { valid: true };
}

function validateAndDetectImage(bytes) {
  if (!bytes || bytes.length < 16) {
    return { valid: false, reason: 'El archivo es demasiado pequeño para ser una imagen válida.' };
  }
  if (hasForbiddenExecutableHeader(bytes)) {
    return {
      valid: false,
      reason: 'Archivo bloqueado por seguridad: se detectó un formato ejecutable, script o documento no permitido.',
    };
  }

  var b0 = bytes[0] & 0xff;
  var b1 = bytes[1] & 0xff;
  var b2 = bytes[2] & 0xff;
  var b3 = bytes[3] & 0xff;
  var b4 = bytes[4] & 0xff;
  var b5 = bytes[5] & 0xff;
  var b6 = bytes[6] & 0xff;
  var b7 = bytes[7] & 0xff;
  var b8 = bytes[8] & 0xff;
  var b9 = bytes[9] & 0xff;
  var b10 = bytes[10] & 0xff;
  var b11 = bytes[11] & 0xff;

  // JPEG: FF D8 FF
  if (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) {
    var jpegCheck = validateJpegStructure(bytes);
    if (!jpegCheck.valid) return jpegCheck;
    return { valid: true, mimeType: 'image/jpeg', extension: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47 &&
    b4 === 0x0d && b5 === 0x0a && b6 === 0x1a && b7 === 0x0a
  ) {
    var pngCheck = validatePngStructure(bytes);
    if (!pngCheck.valid) return pngCheck;
    return { valid: true, mimeType: 'image/png', extension: 'png' };
  }
  // WEBP: RIFF....WEBP
  if (
    b0 === 0x52 && b1 === 0x49 && b2 === 0x46 && b3 === 0x46 &&
    b8 === 0x57 && b9 === 0x45 && b10 === 0x42 && b11 === 0x50
  ) {
    var webpCheck = validateWebpStructure(bytes);
    if (!webpCheck.valid) return webpCheck;
    return { valid: true, mimeType: 'image/webp', extension: 'webp' };
  }

  return {
    valid: false,
    reason: 'Formato no válido. Solo se permiten imágenes reales JPG, PNG o WEBP.',
  };
}

function buildPhotoRecord(row, isAdmin, token) {
  var action = isAdmin ? 'admin_media' : 'gallery_media';
  var url = '?action=' + action + '&id=' + encodeURIComponent(row.id) + (token ? '&token=' + encodeURIComponent(token) : '');
  return {
    id: row.id,
    url: url,
    downloadUrl: url + '&download=1',
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    guestName: row.guestName,
    caption: row.caption,
    status: row.status,
    createdAt: row.createdAt,
  };
}

function verifyAdminSession(db, token) {
  if (!token || typeof token !== 'string') return false;
  var sess = db.adminSessions[token];
  if (!sess) return false;
  if (Date.now() > Number(sess.expiresAtMs || 0)) {
    delete db.adminSessions[token];
    return false;
  }
  return true;
}

function cleanupExpiredAdminSessions(db) {
  var now = Date.now();
  var keys = Object.keys(db.adminSessions || {});
  for (var i = 0; i < keys.length; i++) {
    if (now > Number(db.adminSessions[keys[i]].expiresAtMs || 0)) {
      delete db.adminSessions[keys[i]];
    }
  }
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = String(params.action || 'public_config');
    var folder = getOrCreateDriveFolder();
    var db = loadDb(folder);

    if (action === 'health') {
      return jsonEnvelope(200, {
        ok: true,
        service: 'boda-alison-luis-gas',
        driveFolderId: folder.getId(),
      });
    }

    if (action === 'public_config') {
      var s = db.settings;
      return jsonEnvelope(200, {
        whatsappNumber: s.whatsapp_number || '5356588022',
        galleryAccessEnabled: s.gallery_access_enabled !== 'false',
        autoPublishPhotos: s.auto_publish_photos !== 'false',
        maxFileSizeMb: Number(s.max_file_size_mb || '10'),
        maxFilesPerUpload: Number(s.max_files_per_upload || '10'),
        galleryUnlockedByDate: isGalleryOpenByWeddingDate(),
        galleryUnlockAt: GALLERY_UNLOCK_ISO_HAVANA,
        content: db.siteContent,
      });
    }

    if (action === 'gallery_photos') {
      if (!isGalleryOpenByWeddingDate()) {
        return jsonEnvelope(403, galleryLockedErrorBody());
      }
      var accessEnabled = db.settings.gallery_access_enabled !== 'false';
      var token = String(params.token || '').trim();
      if (accessEnabled && !verifyGalleryToken(token)) {
        return jsonEnvelope(401, {
          error: 'Acceso privado requerido para ver la galería.',
          code: 'GALLERY_UNAUTHORIZED',
        });
      }

      var limit = Math.min(50, Math.max(1, parseInt(params.limit || '24', 10) || 24));
      var offset = Math.max(0, parseInt(params.offset || '0', 10) || 0);
      var approved = db.photos
        .filter(function (p) {
          return p.status === 'approved';
        })
        .sort(function (a, b) {
          return String(b.createdAt).localeCompare(String(a.createdAt));
        });

      var slice = approved.slice(offset, offset + limit).map(function (row) {
        return buildPhotoRecord(row, false, token);
      });

      return jsonEnvelope(200, {
        photos: slice,
        total: approved.length,
        hasMore: offset + slice.length < approved.length,
      });
    }

    if (action === 'gallery_media') {
      if (!isGalleryOpenByWeddingDate()) {
        return jsonEnvelope(403, galleryLockedErrorBody());
      }
      var gAccessEnabled = db.settings.gallery_access_enabled !== 'false';
      var gToken = String(params.token || '').trim();
      if (gAccessEnabled && !verifyGalleryToken(gToken)) {
        return jsonEnvelope(401, { error: 'No autorizado.', code: 'GALLERY_UNAUTHORIZED' });
      }
      var gPhotoId = String(params.id || '').trim();
      var gRow = null;
      for (var i = 0; i < db.photos.length; i++) {
        if (db.photos[i].id === gPhotoId && db.photos[i].status === 'approved') {
          gRow = db.photos[i];
          break;
        }
      }
      if (!gRow) {
        return jsonEnvelope(404, { error: 'Fotografía no encontrada.', code: 'NOT_FOUND' });
      }
      var gFile = DriveApp.getFileById(gRow.driveFileId);
      var gBlob = gFile.getBlob();
      return jsonEnvelope(200, {
        id: gRow.id,
        mimeType: gRow.mimeType,
        originalFilename: gRow.originalFilename,
        base64: Utilities.base64Encode(gBlob.getBytes()),
      });
    }

    if (action === 'admin_bootstrap_status') {
      var envPass = (PropertiesService.getScriptProperties().getProperty('ADMIN_PASSCODE') || '').trim();
      var hasDbHash = Boolean(db.adminPasscodeHash);
      return jsonEnvelope(200, {
        requiresSetup: !envPass && !hasDbHash,
        usesEnvSecret: Boolean(envPass),
      });
    }

    if (action === 'admin_dashboard') {
      var admToken = String(params.token || '').trim();
      if (!verifyAdminSession(db, admToken)) {
        return jsonEnvelope(401, { error: 'Sesión administrativa inválida o expirada.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var totalPhotos = db.photos.length;
      var approvedPhotos = 0;
      var pendingPhotos = 0;
      var rejectedPhotos = 0;
      var totalStorageBytes = 0;
      for (var k = 0; k < db.photos.length; k++) {
        var ph = db.photos[k];
        totalStorageBytes += Number(ph.sizeBytes || 0);
        if (ph.status === 'approved') approvedPhotos++;
        else if (ph.status === 'pending') pendingPhotos++;
        else if (ph.status === 'rejected') rejectedPhotos++;
      }
      var sortedRecent = db.photos
        .slice()
        .sort(function (a, b) {
          return String(b.createdAt).localeCompare(String(a.createdAt));
        })
        .slice(0, 8)
        .map(function (row) {
          return buildPhotoRecord(row, true, '');
        });

      return jsonEnvelope(200, {
        totalPhotos: totalPhotos,
        approvedPhotos: approvedPhotos,
        pendingPhotos: pendingPhotos,
        rejectedPhotos: rejectedPhotos,
        totalStorageBytes: totalStorageBytes,
        autoPublishPhotos: db.settings.auto_publish_photos !== 'false',
        galleryAccessEnabled: db.settings.gallery_access_enabled !== 'false',
        recentPhotos: sortedRecent,
      });
    }

    if (action === 'admin_photos') {
      var aToken = String(params.token || '').trim();
      if (!verifyAdminSession(db, aToken)) {
        return jsonEnvelope(401, { error: 'Sesión administrativa inválida o expirada.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var statusFilter = String(params.status || 'all');
      var aLimit = Math.min(50, Math.max(1, parseInt(params.limit || '30', 10) || 30));
      var aOffset = Math.max(0, parseInt(params.offset || '0', 10) || 0);

      var filtered = db.photos
        .filter(function (p) {
          return statusFilter === 'all' ? true : p.status === statusFilter;
        })
        .sort(function (a, b) {
          return String(b.createdAt).localeCompare(String(a.createdAt));
        });

      var aSlice = filtered.slice(aOffset, aOffset + aLimit).map(function (row) {
        return buildPhotoRecord(row, true, '');
      });

      return jsonEnvelope(200, {
        photos: aSlice,
        total: filtered.length,
        hasMore: aOffset + aSlice.length < filtered.length,
      });
    }

    if (action === 'admin_config') {
      var cfgToken = String(params.token || '').trim();
      if (!verifyAdminSession(db, cfgToken)) {
        return jsonEnvelope(401, { error: 'Sesión administrativa inválida o expirada.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var cfg = db.settings;
      return jsonEnvelope(200, {
        whatsappNumber: cfg.whatsapp_number || '5356588022',
        galleryAccessEnabled: cfg.gallery_access_enabled !== 'false',
        autoPublishPhotos: cfg.auto_publish_photos !== 'false',
        maxFileSizeMb: Number(cfg.max_file_size_mb || '10'),
        maxFilesPerUpload: Number(cfg.max_files_per_upload || '10'),
        maxUploadsPerSession: Number(cfg.max_uploads_per_session || '30'),
        content: db.siteContent,
      });
    }

    if (action === 'admin_media') {
      var mToken = String(params.token || '').trim();
      if (!verifyAdminSession(db, mToken)) {
        return jsonEnvelope(401, { error: 'No autorizado.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var mId = String(params.id || '').trim();
      var mRow = null;
      for (var j = 0; j < db.photos.length; j++) {
        if (db.photos[j].id === mId) {
          mRow = db.photos[j];
          break;
        }
      }
      if (!mRow) {
        return jsonEnvelope(404, { error: 'Fotografía no encontrada.', code: 'NOT_FOUND' });
      }
      var mFile = DriveApp.getFileById(mRow.driveFileId);
      var mBlob = mFile.getBlob();
      return jsonEnvelope(200, {
        id: mRow.id,
        mimeType: mRow.mimeType,
        originalFilename: mRow.originalFilename,
        base64: Utilities.base64Encode(mBlob.getBytes()),
      });
    }

    return jsonEnvelope(404, { error: 'Acción no encontrada.', code: 'NOT_FOUND' });
  } catch (err) {
    return jsonEnvelope(500, { error: 'Error interno en Google Apps Script.', code: 'INTERNAL_ERROR' });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var body = {};
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (parseErr) {
      return jsonEnvelope(400, { error: 'Solicitud JSON inválida.', code: 'INVALID_JSON' });
    }

    var action = String(body.action || '');
    var folder = getOrCreateDriveFolder();
    var db = loadDb(folder);
    cleanupExpiredAdminSessions(db);

    if (action === 'gallery_verify') {
      if (!isGalleryOpenByWeddingDate()) {
        return jsonEnvelope(403, galleryLockedErrorBody());
      }
      var fpVerify = String(body.sessionId || 'guest').slice(0, 64);
      if (!checkRateLimit(db, 'verify:' + fpVerify, 20, 10 * 60 * 1000)) {
        saveDb(folder, db);
        return jsonEnvelope(429, {
          error: 'Demasiados intentos. Espera unos minutos e inténtalo nuevamente.',
          code: 'RATE_LIMITED',
        });
      }

      var accessEnabled = db.settings.gallery_access_enabled !== 'false';
      if (!accessEnabled) {
        var openSigned = signGalleryToken(fpVerify);
        saveDb(folder, db);
        return jsonEnvelope(200, {
          ok: true,
          accessRequired: false,
          galleryToken: openSigned.token,
          expiresAt: openSigned.expiresAt,
        });
      }

      var expectedCode = (PropertiesService.getScriptProperties().getProperty('GALLERY_ACCESS_CODE') || '').trim();
      if (!expectedCode) {
        saveDb(folder, db);
        return jsonEnvelope(503, {
          error: 'El código de acceso privado aún no está configurado en Propiedades del script.',
          code: 'ACCESS_CODE_NOT_CONFIGURED',
        });
      }

      var providedCode = typeof body.accessCode === 'string' ? body.accessCode.trim() : '';
      if (!providedCode || !timingSafeEqual(providedCode, expectedCode)) {
        saveDb(folder, db);
        return jsonEnvelope(401, { error: 'Código de acceso incorrecto.', code: 'INVALID_ACCESS_CODE' });
      }

      var signed = signGalleryToken(fpVerify);
      saveDb(folder, db);
      return jsonEnvelope(200, {
        ok: true,
        accessRequired: true,
        galleryToken: signed.token,
        expiresAt: signed.expiresAt,
      });
    }

    if (action === 'gallery_upload') {
      if (!isGalleryOpenByWeddingDate()) {
        return jsonEnvelope(403, galleryLockedErrorBody());
      }
      var uAccessEnabled = db.settings.gallery_access_enabled !== 'false';
      var uToken = String(body.token || '').trim();
      if (uAccessEnabled && !verifyGalleryToken(uToken)) {
        return jsonEnvelope(401, {
          error: 'Acceso privado requerido para subir fotografías.',
          code: 'GALLERY_UNAUTHORIZED',
        });
      }

      var fpUpload = String(body.sessionId || 'guest').slice(0, 64);
      if (!checkRateLimit(db, 'upload:' + fpUpload, 30, 10 * 60 * 1000)) {
        saveDb(folder, db);
        return jsonEnvelope(429, {
          error: 'Has alcanzado temporalmente el límite de subidas por minuto.',
          code: 'RATE_LIMITED',
        });
      }

      var maxFileSizeMb = Math.max(
        1,
        Math.min(HARD_MAX_FILE_SIZE_MB, Number(db.settings.max_file_size_mb || String(HARD_MAX_FILE_SIZE_MB)))
      );
      var maxFileSizeBytes = Math.min(HARD_MAX_FILE_SIZE_BYTES, maxFileSizeMb * 1024 * 1024);
      var maxUploadsPerSession = Math.max(1, Math.min(100, Number(db.settings.max_uploads_per_session || '30')));

      var sessionCount = 0;
      for (var sIdx = 0; sIdx < db.photos.length; sIdx++) {
        if (db.photos[sIdx].sessionFingerprint === fpUpload) sessionCount++;
      }
      if (sessionCount >= maxUploadsPerSession) {
        return jsonEnvelope(429, {
          error: 'Has alcanzado el máximo de ' + maxUploadsPerSession + ' fotografías permitidas por sesión.',
          code: 'SESSION_QUOTA_EXCEEDED',
        });
      }

      // 1. Validar nombre y bloquear extensiones ejecutables / dobles extensiones
      var nameCheck = validateImageFilename(body.filename);
      if (!nameCheck.valid) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [{ filename: sanitizeFilename(body.filename), reason: nameCheck.reason }],
        });
      }
      var safeName = nameCheck.safeName;

      // 2. Validar contenido Base64 y tamaño estimado antes de decodificar
      var base64Data = typeof body.base64Data === 'string' ? body.base64Data : '';
      if (!base64Data) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [{ filename: safeName, reason: 'El archivo está vacío.' }],
        });
      }

      var maxBase64Chars = Math.ceil(maxFileSizeBytes / 3) * 4;
      if (base64Data.length > maxBase64Chars) {
        return jsonEnvelope(413, {
          uploaded: [],
          rejected: [
            {
              filename: safeName,
              reason: 'Supera el tamaño máximo permitido (' + maxFileSizeMb + ' MB).',
            },
          ],
        });
      }

      if (!isValidBase64String(base64Data)) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [
            {
              filename: safeName,
              reason: 'Codificación de archivo inválida o alterada.',
            },
          ],
        });
      }

      var bytes;
      try {
        bytes = Utilities.base64Decode(base64Data);
      } catch (b64Err) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [{ filename: safeName, reason: 'No se pudo decodificar el archivo enviado.' }],
        });
      }

      // 3. Validar tamaño real decodificado (máximo estricto de 20 MB)
      if (bytes.length === 0) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [{ filename: safeName, reason: 'El archivo está vacío.' }],
        });
      }
      if (bytes.length > maxFileSizeBytes) {
        return jsonEnvelope(413, {
          uploaded: [],
          rejected: [
            {
              filename: safeName,
              reason: 'Supera el tamaño máximo permitido (' + maxFileSizeMb + ' MB).',
            },
          ],
        });
      }

      // 4. Inspección profunda anti-malware, firma binaria real y estructura JPEG/PNG/WEBP
      var inspection = validateAndDetectImage(bytes);
      if (!inspection.valid) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [{ filename: safeName, reason: inspection.reason }],
        });
      }

      // Verificar que la extensión del nombre no contradiga radicalmente el formato real
      var declaredExt = nameCheck.extension === 'jpeg' ? 'jpg' : nameCheck.extension;
      if (declaredExt !== inspection.extension) {
        return jsonEnvelope(400, {
          uploaded: [],
          rejected: [
            {
              filename: safeName,
              reason: 'La extensión del archivo no coincide con su contenido real.',
            },
          ],
        });
      }

      var guestName = sanitizePlainText(body.guestName, 60) || 'Invitado';
      var caption = sanitizePlainText(body.caption, 160);
      var initialStatus = db.settings.auto_publish_photos !== 'false' ? 'approved' : 'pending';
      var photoId = Utilities.getUuid();
      var createdAt = new Date().toISOString();

      // Guardar siempre con nombre UUID seguro + extensión y MIME verificados por firma binaria (nunca datos del cliente)
      var storageFilename = photoId + '.' + inspection.extension;
      var driveBlob = Utilities.newBlob(bytes, inspection.mimeType, storageFilename);
      var driveFile = folder.createFile(driveBlob);
      // Asegurar que el archivo permanezca privado en Drive (nunca público con enlace abierto)
      try {
        driveFile.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
      } catch (shareErr) {
        // Algunos dominios restringen setSharing; el archivo sigue heredando la privacidad de la carpeta
      }
      driveFile.setDescription('Subida por ' + guestName + (caption ? ' — ' + caption : ''));

      var newRow = {
        id: photoId,
        driveFileId: driveFile.getId(),
        originalFilename: safeName,
        mimeType: inspection.mimeType,
        sizeBytes: bytes.length,
        guestName: guestName,
        caption: caption,
        status: initialStatus,
        sessionFingerprint: fpUpload,
        createdAt: createdAt,
      };
      db.photos.unshift(newRow);
      saveDb(folder, db);

      return jsonEnvelope(201, {
        uploaded: [buildPhotoRecord(newRow, false, uToken)],
        rejected: [],
      });
    }

    if (action === 'admin_bootstrap') {
      var envPasscode = (PropertiesService.getScriptProperties().getProperty('ADMIN_PASSCODE') || '').trim();
      if (envPasscode || db.adminPasscodeHash) {
        return jsonEnvelope(409, {
          error: 'La clave inicial de administración ya fue configurada.',
          code: 'ALREADY_CONFIGURED',
        });
      }
      var bootPass = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (bootPass.length < 8) {
        return jsonEnvelope(400, {
          error: 'La clave inicial debe tener al menos 8 caracteres.',
          code: 'WEAK_PASSCODE',
        });
      }
      var salt = Utilities.getUuid().replace(/-/g, '');
      db.adminPasscodeSalt = salt;
      db.adminPasscodeHash = hashPasscode(bootPass, salt);

      var bootToken = Utilities.getUuid() + '-' + Utilities.getUuid();
      var bootExpMs = Date.now() + SESSION_TTL_MS;
      db.adminSessions[bootToken] = { expiresAtMs: bootExpMs };
      saveDb(folder, db);

      return jsonEnvelope(201, {
        token: bootToken,
        expiresAt: new Date(bootExpMs).toISOString(),
      });
    }

    if (action === 'admin_login') {
      var fpLogin = String(body.sessionId || 'admin').slice(0, 64);
      if (!checkRateLimit(db, 'admin_login:' + fpLogin, 10, 10 * 60 * 1000)) {
        saveDb(folder, db);
        return jsonEnvelope(429, {
          error: 'Demasiados intentos de acceso. Espera unos minutos.',
          code: 'RATE_LIMITED',
        });
      }

      var configuredPass = (PropertiesService.getScriptProperties().getProperty('ADMIN_PASSCODE') || '').trim();
      var loginPass = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!configuredPass && !db.adminPasscodeHash) {
        saveDb(folder, db);
        return jsonEnvelope(409, {
          error: 'Debes configurar primero la clave administrativa.',
          code: 'SETUP_REQUIRED',
        });
      }

      var validLogin = false;
      if (configuredPass) {
        validLogin = timingSafeEqual(loginPass, configuredPass);
      } else {
        var computed = hashPasscode(loginPass, db.adminPasscodeSalt);
        validLogin = timingSafeEqual(computed, db.adminPasscodeHash);
      }

      if (!validLogin) {
        saveDb(folder, db);
        return jsonEnvelope(401, { error: 'Clave administrativa incorrecta.', code: 'INVALID_CREDENTIALS' });
      }

      var adminToken = Utilities.getUuid() + '-' + Utilities.getUuid();
      var adminExpMs = Date.now() + SESSION_TTL_MS;
      db.adminSessions[adminToken] = { expiresAtMs: adminExpMs };
      saveDb(folder, db);

      return jsonEnvelope(200, {
        token: adminToken,
        expiresAt: new Date(adminExpMs).toISOString(),
      });
    }

    if (action === 'admin_logout') {
      var loToken = String(body.token || '').trim();
      if (loToken && db.adminSessions[loToken]) {
        delete db.adminSessions[loToken];
        saveDb(folder, db);
      }
      return jsonEnvelope(200, { ok: true });
    }

    if (action === 'admin_update_photo_status') {
      if (!verifyAdminSession(db, String(body.token || '').trim())) {
        return jsonEnvelope(401, { error: 'No autorizado.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var targetId = String(body.photoId || '').trim();
      var nextStatus = String(body.status || '');
      if (nextStatus !== 'approved' && nextStatus !== 'pending' && nextStatus !== 'rejected') {
        return jsonEnvelope(400, { error: 'Estado inválido.', code: 'INVALID_STATUS' });
      }
      var updatedRow = null;
      for (var u = 0; u < db.photos.length; u++) {
        if (db.photos[u].id === targetId) {
          db.photos[u].status = nextStatus;
          updatedRow = db.photos[u];
          break;
        }
      }
      if (!updatedRow) {
        return jsonEnvelope(404, { error: 'Fotografía no encontrada.', code: 'NOT_FOUND' });
      }
      saveDb(folder, db);
      return jsonEnvelope(200, buildPhotoRecord(updatedRow, true, ''));
    }

    if (action === 'admin_delete_photo') {
      if (!verifyAdminSession(db, String(body.token || '').trim())) {
        return jsonEnvelope(401, { error: 'No autorizado.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var delId = String(body.photoId || '').trim();
      var remaining = [];
      var removed = null;
      for (var d = 0; d < db.photos.length; d++) {
        if (db.photos[d].id === delId) {
          removed = db.photos[d];
        } else {
          remaining.push(db.photos[d]);
        }
      }
      if (!removed) {
        return jsonEnvelope(404, { error: 'Fotografía no encontrada.', code: 'NOT_FOUND' });
      }
      try {
        DriveApp.getFileById(removed.driveFileId).setTrashed(true);
      } catch (driveErr) {
        // Si ya fue eliminada manualmente en Drive, continuar limpiando la lista
      }
      db.photos = remaining;
      saveDb(folder, db);
      return jsonEnvelope(200, { ok: true, id: delId });
    }

    if (action === 'admin_update_content') {
      if (!verifyAdminSession(db, String(body.token || '').trim())) {
        return jsonEnvelope(401, { error: 'No autorizado.', code: 'ADMIN_UNAUTHORIZED' });
      }
      var incomingContent = body.content || {};
      var allowedKeys = Object.keys(getDefaultContent());
      for (var c = 0; c < allowedKeys.length; c++) {
        var key = allowedKeys[c];
        if (typeof incomingContent[key] === 'string') {
          db.siteContent[key] = incomingContent[key].trim().slice(0, 500);
        }
      }
      saveDb(folder, db);
      return jsonEnvelope(200, { content: db.siteContent });
    }

    if (action === 'admin_update_settings') {
      if (!verifyAdminSession(db, String(body.token || '').trim())) {
        return jsonEnvelope(401, { error: 'No autorizado.', code: 'ADMIN_UNAUTHORIZED' });
      }
      if (typeof body.whatsappNumber === 'string') {
        var digits = body.whatsappNumber.replace(/\D/g, '').slice(0, 20);
        if (digits) db.settings.whatsapp_number = digits;
      }
      if (typeof body.galleryAccessEnabled === 'boolean') {
        db.settings.gallery_access_enabled = body.galleryAccessEnabled ? 'true' : 'false';
      }
      if (typeof body.autoPublishPhotos === 'boolean') {
        db.settings.auto_publish_photos = body.autoPublishPhotos ? 'true' : 'false';
      }
      if (typeof body.maxFileSizeMb === 'number' && isFinite(body.maxFileSizeMb)) {
        db.settings.max_file_size_mb = String(
          Math.max(1, Math.min(HARD_MAX_FILE_SIZE_MB, Math.round(body.maxFileSizeMb)))
        );
      }
      if (typeof body.maxFilesPerUpload === 'number' && isFinite(body.maxFilesPerUpload)) {
        db.settings.max_files_per_upload = String(Math.max(1, Math.min(20, Math.round(body.maxFilesPerUpload))));
      }
      if (typeof body.maxUploadsPerSession === 'number' && isFinite(body.maxUploadsPerSession)) {
        db.settings.max_uploads_per_session = String(
          Math.max(1, Math.min(100, Math.round(body.maxUploadsPerSession)))
        );
      }
      saveDb(folder, db);
      return jsonEnvelope(200, {
        whatsappNumber: db.settings.whatsapp_number,
        galleryAccessEnabled: db.settings.gallery_access_enabled !== 'false',
        autoPublishPhotos: db.settings.auto_publish_photos !== 'false',
        maxFileSizeMb: Number(db.settings.max_file_size_mb),
        maxFilesPerUpload: Number(db.settings.max_files_per_upload),
        maxUploadsPerSession: Number(db.settings.max_uploads_per_session),
        content: db.siteContent,
      });
    }

    return jsonEnvelope(404, { error: 'Acción no encontrada.', code: 'NOT_FOUND' });
  } catch (err) {
    return jsonEnvelope(500, { error: 'Error interno en Google Apps Script.', code: 'INTERNAL_ERROR' });
  } finally {
    try {
      lock.releaseLock();
    } catch (releaseErr) {
      // ignorar si no se adquirió lock
    }
  }
}
