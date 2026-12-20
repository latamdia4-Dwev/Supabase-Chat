# Supabase Chat Pro

Chat con Supabase (auth, mensajes, mensajes privados), Cloudflare R2 (imágenes, videos y música), radio/música, juegos y página de Opciones (⚙️).

## Estructura de `js/`
- `config.js`: Supabase, URL del Worker de R2 y referencias al DOM.
- `ui.js`: tema, brillo, admin, lightbox, gestor de paneles (`closeOtherPanels`) y `--panel-top`.
- `options.js`: página de Opciones (volumen, colores, texto) guardada en `localStorage`.
- `msg-utils.js`: normalización de texto pegado, render de texto/medios y cola de archivos.
- `chat.js`, `dm.js`: chat general y mensajes privados.
- `music.js`: radio, música, álbumes (incluye álbumes ocultos) y reproductor.
- `games.js`, `lock.js`, `auth.js`, `media-api.js`, `media-picker.js`, `whatsnew.js`, `passwords.js`.

## Versionado
- Semántico (`MAYOR.MENOR.PARCHE`); versión actual: **2.7.0**. Cada entrega se empaqueta como `Supabase-Chat-vX.Y.Z.zip` (excluido de Git con `.gitignore`).
- `scripts/git-history.ps1` (PowerShell) y `scripts/git-history.sh` (bash): comandos de commit fechados por versión.

## Base de datos
- `sql/pending_drafts.sql`: tabla del respaldo del mensaje pendiente (ejecutar una vez en Supabase).
- `sql/separator_delete.sql`: permite borrar separadores del chat (ejecutar una vez en Supabase).

## Worker de R2
- `cloudflare-worker/chunked-upload.js`: ruta `POST /upload/chunk` (subida de videos por fragmentos). Hay que copiarla al Worker; mientras no esté, los videos se suben como antes.

Ver `CHANGELOG.md` para el historial de cambios.
