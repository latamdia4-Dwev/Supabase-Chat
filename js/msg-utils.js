// js/msg-utils.js
// Utilidades compartidas por el chat general y los mensajes privados:
// normalización de texto pegado, render de texto/medios y vista previa de
// archivos en cola. Se carga antes de chat.js y dm.js.

// Solo se quitan las líneas vacías del inicio y los espacios del final.
// Los espacios/tabulaciones al inicio de la primera línea con contenido se
// conservan, porque forman parte de la estructura del texto pegado.
function normalizeMessageText(raw) {
    if (typeof raw !== 'string') return '';
    return raw
        .replace(/\r\n?/g, '\n')
        .replace(/^(?:[ \t]*\n)+/, '')
        .replace(/\s+$/, '');
}

// true si el texto trae sangrías, tabulaciones o columnas alineadas con
// espacios; en ese caso se muestra en bloque monoespaciado.
function isStructuredText(text) {
    if (!text) return false;
    return /\t/.test(text) || /^[ ]+\S/m.test(text) || /\S {2,}\S/.test(text);
}

// Enlaces: http(s):// y www. Solo se aceptan esos esquemas (nunca javascript:, data:, etc.).
const MESSAGE_URL_REGEX = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;

// Quita puntuación final que no suele ser parte del enlace ("mira https://a.com.", "(https://a.com)")
function splitUrlTrailingPunctuation(rawUrl) {
    let url = rawUrl;
    let trailing = '';
    while (url.length > 0) {
        const last = url[url.length - 1];
        const unbalancedParen = last === ')' && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length;
        if (/[.,;:!?\]}'"]/.test(last) || unbalancedParen) {
            trailing = last + trailing;
            url = url.slice(0, -1);
        } else {
            break;
        }
    }
    return { url, trailing };
}

// Llena 'el' con el texto, convirtiendo los enlaces en <a> que abren en una pestaña nueva.
// Se construye con nodos de texto (no innerHTML), así el contenido nunca se interpreta como HTML.
function appendTextWithLinks(el, text) {
    let lastIndex = 0;
    MESSAGE_URL_REGEX.lastIndex = 0;
    let match;
    while ((match = MESSAGE_URL_REGEX.exec(text)) !== null) {
        const { url, trailing } = splitUrlTrailingPunctuation(match[0]);
        if (match.index > lastIndex) el.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        if (url.length > 0) {
            const a = document.createElement('a');
            a.href = /^www\./i.test(url) ? 'https://' + url : url;
            a.textContent = url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className = 'msg-link';
            // El clic en el enlace no debe activar otras acciones de la burbuja
            a.addEventListener('click', (e) => e.stopPropagation());
            el.appendChild(a);
        }
        if (trailing) el.appendChild(document.createTextNode(trailing));
        lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) el.appendChild(document.createTextNode(text.slice(lastIndex)));
}

// Agrega el texto de un mensaje al contenedor y devuelve el elemento creado.
function appendMessageText(container, text, isHidden) {
    const el = document.createElement(isStructuredText(text) ? 'pre' : 'p');
    if (el.tagName === 'PRE') {
        el.className = 'msg-pre';
    } else {
        el.style.margin = '0';
        el.style.whiteSpace = 'pre-wrap';
    }
    if (isHidden) {
        el.style.textDecoration = 'line-through';
        el.style.opacity = '0.6';
    }
    appendTextWithLinks(el, text);
    container.appendChild(el);
    return el;
}

// Mantiene la vista pegada al último mensaje mientras el usuario esté abajo.
// Las imágenes/videos terminan de cargar después de dibujarse y agrandan el
// contenido: sin esto la vista quedaba a mitad del historial al abrir un chat.
function keepScrollPinnedToBottom(container) {
    if (!container) return;
    let pinned = true;
    container.addEventListener('scroll', () => {
        pinned = container.scrollHeight - container.scrollTop - container.clientHeight < 80;
    }, { passive: true });
    const restick = () => { if (pinned) container.scrollTop = container.scrollHeight; };
    // load/loadedmetadata no burbujean: se escuchan en fase de captura
    container.addEventListener('load', restick, true);
    container.addEventListener('loadedmetadata', restick, true);
    // También si el cuadro se achica (barra de filtros que crece, cambio de vista, ventana)
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(restick).observe(container);
}

function scrollToLatest(container) {
    if (!container) return;
    container.scrollTop = container.scrollHeight;
    requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
}

// Windows no siempre da tipo MIME a lo pegado desde el Explorador (.mkv, .mov…):
// se deduce por la extensión. Devuelve el File con tipo image/ o video/, o null.
const MEDIA_EXT_TYPES = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
    avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', heic: 'image/heic',
    mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime',
    mkv: 'video/x-matroska', avi: 'video/x-msvideo', '3gp': 'video/3gpp', wmv: 'video/x-ms-wmv'
};
function asMediaFile(file) {
    if (!file || !file.size) return null;
    if (/^(image|video)\//.test(file.type)) return file;
    const ext = (file.name || '').split('.').pop().toLowerCase();
    const type = MEDIA_EXT_TYPES[ext];
    return type ? new File([file], file.name, { type, lastModified: file.lastModified }) : null;
}

function isMediaFile(file) {
    return !!file.type && (file.type.startsWith('image/') || file.type.startsWith('video/'));
}

// Adjuntos que no son imagen/video: nombre y tamaño van en el fragmento de la URL.
function buildFileAttachmentUrl(url, file) {
    return `${url}#file=${encodeURIComponent(file.name || 'archivo')}&size=${file.size || 0}`;
}

function parseFileAttachment(url) {
    const hashIndex = url ? url.indexOf('#file=') : -1;
    if (hashIndex === -1) return null;
    const params = new URLSearchParams(url.slice(hashIndex + 1));
    return {
        url: url.slice(0, hashIndex),
        name: params.get('file') || 'archivo',
        size: parseInt(params.get('size') || '0', 10)
    };
}

function formatFileSize(bytes) {
    if (!bytes || bytes < 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Tarjeta descargable para archivos que no son imagen ni video
function appendFileCard(container, attachment) {
    const a = document.createElement('a');
    a.className = 'msg-file';
    a.href = attachment.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = attachment.name;
    a.title = 'Abrir o descargar';
    a.addEventListener('click', (e) => e.stopPropagation());

    const icon = document.createElement('span');
    icon.className = 'msg-file-icon';
    icon.textContent = '📎';
    const info = document.createElement('span');
    info.className = 'msg-file-info';
    const name = document.createElement('span');
    name.className = 'msg-file-name';
    name.textContent = attachment.name;
    info.appendChild(name);
    const sizeText = formatFileSize(attachment.size);
    if (sizeText) {
        const size = document.createElement('span');
        size.className = 'msg-file-size';
        size.textContent = sizeText;
        info.appendChild(size);
    }
    a.appendChild(icon);
    a.appendChild(info);
    container.appendChild(a);
}

function isVideoUrl(url) {
    return !!url && (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url) || url.includes('video_'));
}

// Videos con reproductor; imágenes que se abren con el zoom (lightbox).
function appendMessageMedia(container, url) {
    if (!url) return;
    const attachment = parseFileAttachment(url);
    if (attachment) { appendFileCard(container, attachment); return; }
    if (isVideoUrl(url)) {
        const video = document.createElement('video');
        video.src = url;
        video.controls = true;
        video.preload = 'metadata';
        container.appendChild(video);
    } else {
        const img = document.createElement('img');
        img.src = url;
        img.onclick = () => openLightbox(url);
        container.appendChild(img);
    }
}

// Dibuja las miniaturas de una cola de archivos. 'queue' se modifica en su
// lugar al quitar un elemento y se invoca 'onChange' para volver a dibujar.
function renderFileQueuePreview(container, queue, onChange) {
    if (!container) return;
    container.innerHTML = '';
    if (queue.length === 0) {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'flex';
    queue.forEach((file, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'preview-item';

        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn-remove';
        removeBtn.type = 'button';
        removeBtn.textContent = '×';
        removeBtn.onclick = (e) => {
            e.preventDefault();
            queue.splice(index, 1);
            onChange();
        };
        itemDiv.appendChild(removeBtn);

        if (file.type.startsWith('image/')) {
            const img = document.createElement('img');
            img.src = URL.createObjectURL(file);
            itemDiv.appendChild(img);
        } else if (file.type.startsWith('video/')) {
            const video = document.createElement('video');
            video.src = URL.createObjectURL(file);
            video.muted = true;
            itemDiv.appendChild(video);
        } else {
            const icon = document.createElement('div');
            icon.className = 'file-icon';
            icon.textContent = '📁';
            icon.title = file.name;
            itemDiv.appendChild(icon);
            const caption = document.createElement('div');
            caption.className = 'file-caption';
            caption.textContent = file.name;
            itemDiv.appendChild(caption);
        }
        container.appendChild(itemDiv);
    });
}
