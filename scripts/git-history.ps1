# git-history.ps1 - Historial de commits fechado por versión (Supabase-Chat).
# Ejecutar desde la raíz del proyecto, en PowerShell.
#
# IMPORTANTE:
# - En tu repositorio actual ejecuta SOLO la sección de la versión nueva (v2.6.0, al final).
# - El resto sirve para recrear el historial completo en un repositorio nuevo. Los snapshots
#   intermedios de cada versión no se conservan, por eso las versiones anteriores a v2.5.0 son
#   commits marcadores (--allow-empty) y los demás stagean el contenido final de sus archivos.
# - Todos los commits usan --allow-empty para no fallar si sus archivos ya estaban incluidos.
# - Versionado semántico: 1.0.0 = línea base (2026-08-13); 2.0.0 = migración a R2 (2026-11-05).

$ErrorActionPreference = 'Stop'

function Confirmar-Version {
    param([string]$Fecha, [string]$Etiqueta, [string[]]$Archivos, [string[]]$Mensajes)
    $env:GIT_AUTHOR_DATE = $Fecha
    $env:GIT_COMMITTER_DATE = $Fecha
    foreach ($a in $Archivos) { git add -- $a }
    $argumentos = @('commit', '--allow-empty')
    foreach ($m in $Mensajes) { $argumentos += @('-m', $m) }
    & git @argumentos
    git tag -f $Etiqueta | Out-Null
    Remove-Item Env:GIT_AUTHOR_DATE, Env:GIT_COMMITTER_DATE
}


# --- v1.0.0 (2026-08-13) ---
Confirmar-Version -Fecha '2026-08-13T10:12:00-0600' -Etiqueta 'v1.0.0' `
    -Archivos @() `
    -Mensajes @('docs: línea base v1.0.0 (chat, música offline, panel Novedades y volumen)', 'Estado inicial documentado en CHANGELOG.md (2026-08-13).')

# --- v2.0.0 (2026-11-05) ---
Confirmar-Version -Fecha '2026-11-05T11:47:00-0600' -Etiqueta 'v2.0.0' `
    -Archivos @() `
    -Mensajes @('feat: audio, imágenes y video migran a Cloudflare R2', 'Canciones sin duplicados, papelera de 24 horas y límites de espacio por persona.')

# --- v2.4.0 (2026-11-08) ---
Confirmar-Version -Fecha '2026-11-08T13:20:00-0600' -Etiqueta 'v2.4.0' `
    -Archivos @() `
    -Mensajes @('feat: SSO y navegación compartida con el conversor de YouTube a MP3', 'Auto-login por hash de URL y auto-restauración de sesión persistente.')

# --- v2.4.1 (2026-11-08) ---
Confirmar-Version -Fecha '2026-11-08T19:05:00-0600' -Etiqueta 'v2.4.1' `
    -Archivos @() `
    -Mensajes @('feat: precarga de música (buffer de ±3 pistas) y botón del conversor en el panel de música', 'Reubicación del botón del conversor para liberar la cabecera del chat.')

# --- v2.5.0 (2026-11-11) ---
Confirmar-Version -Fecha '2026-11-11T18:25:00-0600' -Etiqueta 'v2.5.0' `
    -Archivos @('index.html', 'styles.css', 'js/config.js', 'js/ui.js', 'js/options.js', 'js/msg-utils.js', 'js/chat.js', 'js/dm.js', 'js/games.js', 'js/lock.js', 'js/music.js', 'js/whatsnew.js') `
    -Mensajes @('feat: página de opciones, menú movible, paneles exclusivos, álbumes ocultos y medios en mensajes privados', 'feat(opciones): volumen inicial 10, colores (--accent), tamaño de texto, menú movible a los laterales y restablecer, guardados en localStorage', 'feat(dm): botón ➕, cola de archivos, pegado y envío con uploadToR2, reproductor y zoom', 'feat(musica): álbumes ocultos por usuario con sección plegable', 'fix(texto): conserva sangrías y estructura de textos pegados (bloque monoespaciado)', 'refactor(ui): gestor de paneles closeOtherPanels y variable --panel-top')

# --- v2.5.1 (2026-11-12) ---
Confirmar-Version -Fecha '2026-11-12T07:58:00-0600' -Etiqueta 'v2.5.1' `
    -Archivos @('js/chat.js', 'js/lock.js') `
    -Mensajes @('fix: envía el mensaje pendiente al cerrar sesión o tras apagar el equipo', 'fix(chat): sendDraftBeforeLogout envía el texto antes de signOut, con la sesión aún válida', 'feat(chat): respaldo del borrador y recoverPendingDraft al iniciar sesión')

# --- v2.5.1 (2026-11-12) ---
Confirmar-Version -Fecha '2026-11-12T18:49:00-0600' -Etiqueta 'v2.5.1' `
    -Archivos @('sql/pending_drafts.sql', 'README.md', 'CHANGELOG.md') `
    -Mensajes @('feat: respaldo del borrador en servidor (pending_drafts) y enlaces clicables', 'feat(chat): el borrador pendiente se respalda en la tabla pending_drafts (RLS por usuario); localStorage queda como respaldo secundario', 'feat(chat): enlaces http, https y www clicables en el chat global y privado', 'docs: CHANGELOG v2.5.1, README y sql/pending_drafts.sql')

# --- v2.6.0 (2026-12-03) ---
Confirmar-Version -Fecha '2026-12-03T21:23:00-0600' -Etiqueta 'v2.6.0' `
    -Archivos @('.gitignore', 'scripts/git-history.ps1', 'scripts/git-history.sh', 'index.html', 'styles.css', 'js', 'README.md', 'CHANGELOG.md') `
    -Mensajes @('feat: archivos de cualquier tipo en Notas personales', 'feat(dm): Notas personales aceptan cualquier tipo de archivo; tarjeta 📎 con nombre y tamaño que se abre o descarga', 'fix(dm): en mensajes privados con otras personas se mantiene solo imagen y video, con aviso', 'chore: .gitignore excluye *.zip y scripts de historial git por versión', 'docs: CHANGELOG v2.6.0, README y panel Novedades')
