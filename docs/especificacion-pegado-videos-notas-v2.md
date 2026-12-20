# Especificación v2: Pegar, arrastrar y enlazar videos en Notas (Supabase Chat Pro)

Versión mejorada de `especificacion_pegado_videos_notas.md`. Corrige el diagnóstico con lo que de verdad pasaba en el código y añade criterios de aceptación y casos límite: video grande, formatos que el navegador no reproduce, caída de red a mitad de subida, varias pegadas seguidas, progreso visible y límite de tamaño.

La columna **Estado** indica cómo está en la rama `v2.7.0-supabase-chat-pro`.

---

## 1. Diagnóstico real

El filtro `image/` + `video/` ya existía. Los videos fallaban por otras razones:

| Causa | Efecto | Arreglo |
|-------|--------|---------|
| Windows no le da tipo MIME a muchos videos copiados en el Explorador (`.mkv`, a veces `.mov`, `.avi`): `file.type === ""`. | El archivo se descartaba y el código caía a `navigator.clipboard.read()`, que no entrega videos, y mostraba un error. | `asMediaFile()` en `msg-utils.js` deduce el tipo por la extensión. |
| Solo se leía `clipboardData.items`. Con varios archivos copiados, algunos navegadores solo exponen el primero ahí. | Se perdían archivos. | Se lee primero `clipboardData.files` y `items` queda como respaldo. |
| Cada archivo pegado lanzaba su propia subida, y todas corrían a la vez. | El progreso de una pisaba el de otra y el orden de inserción era al azar. | Las subidas van **en fila** (`noteUploadQueue`). |
| Un error cortaba la subida de los archivos siguientes. | Pegar 3 y que falle el 1º perdía los otros 2. | Cada archivo se maneja aparte; al final se muestra un solo aviso con los que fallaron. |

---

## 2. Comportamiento requerido

### 2.1. Pegar archivos (Ctrl+V)
* Un único manejador global de `paste` (`chat.js`) decide a dónde va lo pegado. Si hay una nota abierta va a la nota; si hay un privado abierto, al privado; si no, al chat general.
* Acepta `image/*` y `video/*`, y también archivos sin tipo cuya extensión sea de imagen (`png jpg jpeg gif webp avif bmp svg heic`) o de video (`mp4 m4v webm ogv mov mkv avi 3gp wmv`).
* `preventDefault()` siempre que haya archivos, para que no se pegue el nombre como texto.
* Un archivo que no es imagen ni video muestra un aviso claro, sin errores del portapapeles.
* Pegar en una nota inserta los medios **en el bloque y la posición del cursor**, sin tocar los separadores.

### 2.2. Arrastrar y soltar
* Mismo flujo que pegar. Soltar sobre un cuadro de texto lo inserta en ese bloque.
* Mientras se arrastra, el editor se resalta (`notes-drop-active`).

### 2.3. Pegar un enlace
* Si se pega una URL sola que termina en extensión de imagen o video (`.mp4`, `.webm`, `.mov`…), se inserta como medio `[[video:URL]]` con reproductor.
* Los enlaces de YouTube y similares se quedan como enlace: no se pueden reproducir en un `<video>`.

### 2.4. Subida
* Videos: por fragmentos de **1 MB** con `file.slice()`, cada uno con hasta **3 reintentos** (espera 0,5 s, 1 s y 1,5 s). No se recomprime nada.
* Si el Worker no tiene `/upload/chunk` (404/405), se usa la subida normal.
* Varias pegadas seguidas van en **fila**: se suben en orden y se insertan en orden.

### 2.5. Progreso visible
* La barra de la nota muestra `Subiendo <nombre> (2/3)… 45%`.
* En modo Enfoque, la barra superior queda desplegada mientras haya subidas (`notes-uploading`), para que el progreso se vea.
* Cerrar o recargar la pestaña con subidas a medias pide confirmación (`beforeunload`).

### 2.6. Errores y casos límite

| Caso | Comportamiento |
|------|----------------|
| Red caída a mitad de subida | Se reintenta cada fragmento 3 veces. Si sigue fallando, ese archivo se avisa al final y los demás siguen. |
| Video muy grande | Lo decide el Worker (`maxBytes` en `cloudflare-worker/chunked-upload.js`): responde 413 "Archivo demasiado grande" y el aviso lo muestra. |
| Formato que el navegador no reproduce (`.mkv`, `.avi`, `.wmv`, códecs raros) | Se sube igual. Si el `<video>` da error, se reemplaza por el enlace "🎬 Este navegador no reproduce este video: abrir o descargar". |
| Se cambia de nota durante la subida | Los medios van al final de la **nota original**: se lee su cuerpo guardado y se le agregan, sin ir a la nota abierta. |
| Archivo de 0 bytes | Se ignora. Si era lo único pegado, se intenta el portapapeles moderno como antes. |
| Sesión expirada | Aviso "Tu sesión expiró. Inicia sesión de nuevo." y no se inserta nada. |
| Pegar un video copiado desde otra pestaña web | Los navegadores no lo permiten (solo copian la URL). Se pega como enlace (2.3). |

### 2.7. Filtros
* Los videos pegados se guardan como `[[video:URL]]`, igual que los adjuntados con **+ Adjuntar**, así que aparecen en el filtro **Videos** de la nota.

---

## 3. Pendiente / fuera de alcance

* Vista previa instantánea con `URL.createObjectURL()` mientras sube. Hoy el reproductor aparece al terminar y, mientras tanto, se ve el porcentaje.
* Límite de tamaño en el cliente antes de empezar: hoy lo aplica el Worker, y conviene que los dos usen el mismo número.
* Cancelar una subida en curso.

## 4. Casos de prueba

- [x] Pegar `clip.mkv` sin tipo MIME y `v.mp4` juntos: los dos se insertan en orden, con progreso `1/2` y `2/2`.
- [x] Pegar un archivo que falla (red caída): aviso con su nombre y el error; los demás se insertan.
- [x] Tres pegadas seguidas: se suben en fila y quedan en orden.
- [x] Cambiar de nota durante la subida: el video queda en la nota original.
- [x] Video que el navegador no reproduce: se muestra el enlace de descarga.
- [ ] En tu PC, Ctrl+C en el Explorador de Windows y Ctrl+V en una nota con un `.mp4` real de más de 20 MB (necesita el Worker y Supabase reales).
- [ ] Arrastrar un video desde una carpeta a un bloque concreto de la nota.
