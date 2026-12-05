#!/usr/bin/env bash
# git-history.sh - Historial de commits fechado por versión (Supabase-Chat).
# Ejecutar desde la raíz del proyecto. Mismas notas que git-history.ps1:
# en tu repositorio actual ejecuta SOLO la sección de la versión nueva (v2.6.0, al final).
set -euo pipefail

confirmar_version() {
  local fecha="$1" etiqueta="$2"; shift 2
  local archivos=() mensajes=() modo=a
  for x in "$@"; do
    if [ "$x" = "--" ]; then modo=m; continue; fi
    if [ "$modo" = a ]; then archivos+=("$x"); else mensajes+=(-m "$x"); fi
  done
  for a in "${archivos[@]+"${archivos[@]}"}"; do git add -- "$a"; done
  GIT_AUTHOR_DATE="$fecha" GIT_COMMITTER_DATE="$fecha" git commit --allow-empty "${mensajes[@]}"
  git tag -f "$etiqueta" >/dev/null
}


# --- v1.0.0 (2026-08-13) ---
confirmar_version '2026-08-13T10:12:00-0600' 'v1.0.0'  -- 'docs: línea base v1.0.0 (chat, música offline, panel Novedades y volumen)' 'Estado inicial documentado en CHANGELOG.md (2026-08-13).'

# --- v2.0.0 (2026-11-05) ---
confirmar_version '2026-11-05T11:47:00-0600' 'v2.0.0'  -- 'feat: audio, imágenes y video migran a Cloudflare R2' 'Canciones sin duplicados, papelera de 24 horas y límites de espacio por persona.'

# --- v2.4.0 (2026-11-08) ---
confirmar_version '2026-11-08T13:20:00-0600' 'v2.4.0'  -- 'feat: SSO y navegación compartida con el conversor de YouTube a MP3' 'Auto-login por hash de URL y auto-restauración de sesión persistente.'

# --- v2.4.1 (2026-11-08) ---
confirmar_version '2026-11-08T19:05:00-0600' 'v2.4.1'  -- 'feat: precarga de música (buffer de ±3 pistas) y botón del conversor en el panel de música' 'Reubicación del botón del conversor para liberar la cabecera del chat.'

# --- v2.5.0 (2026-11-11) ---
confirmar_version '2026-11-11T18:25:00-0600' 'v2.5.0' 'index.html' 'styles.css' 'js/config.js' 'js/ui.js' 'js/options.js' 'js/msg-utils.js' 'js/chat.js' 'js/dm.js' 'js/games.js' 'js/lock.js' 'js/music.js' 'js/whatsnew.js' -- 'feat: página de opciones, menú movible, paneles exclusivos, álbumes ocultos y medios en mensajes privados' 'feat(opciones): volumen inicial 10, colores (--accent), tamaño de texto, menú movible a los laterales y restablecer, guardados en localStorage' 'feat(dm): botón ➕, cola de archivos, pegado y envío con uploadToR2, reproductor y zoom' 'feat(musica): álbumes ocultos por usuario con sección plegable' 'fix(texto): conserva sangrías y estructura de textos pegados (bloque monoespaciado)' 'refactor(ui): gestor de paneles closeOtherPanels y variable --panel-top'

# --- v2.5.1 (2026-11-12) ---
confirmar_version '2026-11-12T07:58:00-0600' 'v2.5.1' 'js/chat.js' 'js/lock.js' -- 'fix: envía el mensaje pendiente al cerrar sesión o tras apagar el equipo' 'fix(chat): sendDraftBeforeLogout envía el texto antes de signOut, con la sesión aún válida' 'feat(chat): respaldo del borrador y recoverPendingDraft al iniciar sesión'

# --- v2.5.1 (2026-11-12) ---
confirmar_version '2026-11-12T18:49:00-0600' 'v2.5.1' 'sql/pending_drafts.sql' 'README.md' 'CHANGELOG.md' -- 'feat: respaldo del borrador en servidor (pending_drafts) y enlaces clicables' 'feat(chat): el borrador pendiente se respalda en la tabla pending_drafts (RLS por usuario); localStorage queda como respaldo secundario' 'feat(chat): enlaces http, https y www clicables en el chat global y privado' 'docs: CHANGELOG v2.5.1, README y sql/pending_drafts.sql'

# --- v2.6.0 (2026-12-03) ---
confirmar_version '2026-12-03T21:23:00-0600' 'v2.6.0' '.gitignore' 'scripts/git-history.ps1' 'scripts/git-history.sh' 'index.html' 'styles.css' 'js' 'README.md' 'CHANGELOG.md' -- 'feat: archivos de cualquier tipo en Notas personales' 'feat(dm): Notas personales aceptan cualquier tipo de archivo; tarjeta 📎 con nombre y tamaño que se abre o descarga' 'fix(dm): en mensajes privados con otras personas se mantiene solo imagen y video, con aviso' 'chore: .gitignore excluye *.zip y scripts de historial git por versión' 'docs: CHANGELOG v2.6.0, README y panel Novedades'
