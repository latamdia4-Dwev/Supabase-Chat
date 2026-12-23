// js/media-api.js
// Cliente del Worker de Cloudflare (R2) para audio y video.
// Requiere MEDIA_API_URL (config.js) y supabaseClient. Cargar después de config.js.

// Las canciones nuevas viven en R2 y su file_name empieza con "music/".
// Las viejas (Supabase Storage) no tienen ese prefijo: se siguen leyendo
// por el camino anterior mientras existan.
function isR2MusicKey(key) {
    return typeof key === 'string' && key.startsWith('music/');
}

async function getAccessToken() {
    const { data } = await supabaseClient.auth.getSession();
    return data && data.session ? data.session.access_token : null;
}

function assertMediaApiConfigured() {
    if (!MEDIA_API_URL || MEDIA_API_URL.includes('TU-WORKER')) {
        throw new Error('Falta configurar MEDIA_API_URL en js/config.js (URL de tu Worker de Cloudflare).');
    }
}

// kind: 'music' | 'chat'. Devuelve { key } (music) o { key, url } (chat).
async function uploadToR2(kind, file) {
    assertMediaApiConfigured();
    const token = await getAccessToken();
    if (!token) throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');

    const res = await fetch(`${MEDIA_API_URL}/upload/${kind}`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': file.type || 'application/octet-stream',
            'X-File-Name': encodeURIComponent(file.name || 'archivo')
        },
        body: file
    });

    let payload = null;
    try { payload = await res.json(); } catch (e) { /* sin cuerpo JSON */ }
    if (!res.ok) throw new Error((payload && payload.error) || `Error ${res.status} al subir el archivo.`);
    return payload;
}

// ── SUBIDA POR FRAGMENTOS (videos) ─────────────────────────────────────
// En redes que bloquean o cortan POST grandes, el video se parte con
// file.slice() en bloques de 1 MB y se envía uno por uno (POST /upload/chunk).
// No se recomprime nada: el Worker junta los bytes en orden y guarda el
// archivo idéntico en R2 (ver cloudflare-worker/chunked-upload.js).
const UPLOAD_CHUNK_SIZE = 1024 * 1024;
const UPLOAD_CHUNK_RETRIES = 3;

function newUploadId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

async function postChunk(kind, token, file, uploadId, index, total) {
    const start = index * UPLOAD_CHUNK_SIZE;
    const body = file.slice(start, Math.min(start + UPLOAD_CHUNK_SIZE, file.size));
    let lastErr = null;
    for (let attempt = 0; attempt < UPLOAD_CHUNK_RETRIES; attempt++) {
        try {
            // Metadatos en la URL, no en cabeceras nuevas: así no hay preflight CORS
            // que algunas redes (proxy/VPN) bloquean y el navegador muestra "Failed to fetch".
            const qs = new URLSearchParams({
                kind, id: uploadId, i: String(index), n: String(total),
                type: file.type || 'application/octet-stream'
            });
            const res = await fetch(`${MEDIA_API_URL}/upload/chunk?${qs}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/octet-stream',
                    'X-File-Name': encodeURIComponent(file.name || 'archivo')
                },
                body
            });
            let payload = null;
            try { payload = await res.json(); } catch (e) { /* sin cuerpo JSON */ }
            if (res.status === 404 || res.status === 405) {
                const err = new Error('El Worker no tiene /upload/chunk');
                err.chunkUnsupported = true;
                throw err;
            }
            if (!res.ok) throw new Error((payload && payload.error) || `Error ${res.status} en el fragmento ${index + 1}/${total}.`);
            return payload;
        } catch (err) {
            if (err.chunkUnsupported) throw err;
            lastErr = err;
            await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
        }
    }
    throw lastErr;
}

// Igual que uploadToR2 pero por fragmentos. onProgress(0..1) opcional.
async function uploadToR2Chunked(kind, file, onProgress) {
    assertMediaApiConfigured();
    const token = await getAccessToken();
    if (!token) throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');

    const total = Math.max(1, Math.ceil(file.size / UPLOAD_CHUNK_SIZE));
    const uploadId = newUploadId();
    let payload = null;
    for (let i = 0; i < total; i++) {
        payload = await postChunk(kind, token, file, uploadId, i, total);
        if (onProgress) onProgress((i + 1) / total);
    }
    if (!payload || !payload.url) throw new Error('El servidor no devolvió la URL del archivo ensamblado (revisa /upload/chunk en el Worker).');
    return payload;
}

// Punto único para subir medios: los videos van por fragmentos; si el Worker
// todavía no tiene /upload/chunk, se usa la subida normal para no romper nada.
async function uploadMediaFile(kind, file, onProgress) {
    if (file.type && file.type.startsWith('video/')) {
        try {
            return await uploadToR2Chunked(kind, file, onProgress);
        } catch (err) {
            if (!err.chunkUnsupported) throw err;
            console.warn('Subida por fragmentos no disponible en el Worker; usando subida normal.');
        }
    }
    const result = await uploadToR2(kind, file);
    if (onProgress) onProgress(1);
    return result;
}

// URL temporal de reproducción (se cachea hasta poco antes de vencer).
const r2SignedUrlCache = new Map();

async function getR2SignedUrl(key) {
    const cached = r2SignedUrlCache.get(key);
    if (cached && cached.expiresAt > Date.now() + 60000) return cached.url;

    assertMediaApiConfigured();
    const token = await getAccessToken();
    if (!token) throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');

    const res = await fetch(`${MEDIA_API_URL}/sign`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ key })
    });
    let payload = null;
    try { payload = await res.json(); } catch (e) { /* sin cuerpo JSON */ }
    if (!res.ok) throw new Error((payload && payload.error) || `Error ${res.status} al obtener la canción.`);

    r2SignedUrlCache.set(key, { url: payload.url, expiresAt: Date.now() + payload.expiresIn * 1000 });
    return payload.url;
}
