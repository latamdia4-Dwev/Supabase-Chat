// cloudflare-worker/chunked-upload.js
// Ruta POST /upload/chunk para el Worker de R2 (el que vive en MEDIA_API_URL).
// El cliente (js/media-api.js → uploadToR2Chunked) manda el video partido en
// bloques de 1 MB, uno por petición, con estas cabeceras:
//   X-File-Id, X-Chunk-Index, X-Total-Chunks, X-File-Type, X-File-Name, X-Upload-Kind
// Cada bloque se guarda tal cual en R2 bajo tmp-chunks/; al llegar el último se
// juntan EN ORDEN en un solo objeto (bytes idénticos, sin recomprimir) y se
// borran los temporales. Responde lo mismo que /upload/chat: { key, url }.
//
// CÓMO INTEGRARLO en el worker.js existente (no está en este repo):
//   1. Copia esta función al worker.
//   2. En el router, antes de /upload/:kind:
//        if (request.method === 'POST' && url.pathname === '/upload/chunk')
//          return handleChunkUpload(request, env, { userId, buildKey, publicUrl, maxBytes, json });
//      usando las MISMAS funciones que ya usa /upload/chat para validar la sesión
//      (userId), armar la clave del archivo (buildKey), la URL pública (publicUrl),
//      el tamaño máximo (maxBytes) y responder JSON (json). Ajusta env.BUCKET al
//      nombre real del binding de R2.
//   3. Recomendado: regla de ciclo de vida en el bucket que borre "tmp-chunks/"
//      después de 1 día (subidas abandonadas a medias).
//   4. CORS: permite las cabeceras X-File-Id, X-Chunk-Index, X-Total-Chunks,
//      X-File-Type, X-File-Name y X-Upload-Kind en la respuesta a OPTIONS.

const MAX_CHUNK_BYTES = 2 * 1024 * 1024 + 1024;

async function handleChunkUpload(request, env, { userId, buildKey, publicUrl, maxBytes, json }) {
    const fileId = request.headers.get('X-File-Id') || '';
    const index = parseInt(request.headers.get('X-Chunk-Index'), 10);
    const total = parseInt(request.headers.get('X-Total-Chunks'), 10);
    const fileType = request.headers.get('X-File-Type') || 'application/octet-stream';
    const fileName = decodeURIComponent(request.headers.get('X-File-Name') || 'archivo');

    if (!/^[A-Za-z0-9-]{8,64}$/.test(fileId)) return json({ error: 'X-File-Id inválido' }, 400);
    if (!Number.isInteger(index) || !Number.isInteger(total) || total < 1 || index < 0 || index >= total) {
        return json({ error: 'Índice de fragmento inválido' }, 400);
    }
    // El cliente manda bloques de 1 MB: más bloques que esto no puede caber en maxBytes
    if (total > Math.ceil(maxBytes / (1024 * 1024)) + 1) return json({ error: 'Archivo demasiado grande' }, 413);

    const chunk = await request.arrayBuffer();
    if (chunk.byteLength === 0 || chunk.byteLength > MAX_CHUNK_BYTES) return json({ error: 'Fragmento de tamaño inválido' }, 400);

    // El prefijo incluye el usuario: nadie puede escribir en la subida de otro
    const prefix = `tmp-chunks/${userId}/${fileId}/`;
    await env.BUCKET.put(prefix + String(index).padStart(6, '0'), chunk);

    if (index < total - 1) return json({ ok: true, received: index });

    // Último fragmento: comprobar que estén todos y ensamblar en orden
    const parts = [];
    let cursor;
    do {
        const page = await env.BUCKET.list({ prefix, cursor });
        parts.push(...page.objects);
        cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    parts.sort((a, b) => a.key.localeCompare(b.key));
    if (parts.length !== total) return json({ error: `Faltan fragmentos (${parts.length}/${total})` }, 409);

    const size = parts.reduce((sum, p) => sum + p.size, 0);
    if (size > maxBytes) {
        await env.BUCKET.delete(parts.map(p => p.key));
        return json({ error: 'Archivo demasiado grande' }, 413);
    }

    const key = buildKey('chat', fileName, fileType);
    const { readable, writable } = new FixedLengthStream(size);
    const putPromise = env.BUCKET.put(key, readable, { httpMetadata: { contentType: fileType } });
    const writer = writable.getWriter();
    try {
        for (const part of parts) {
            const obj = await env.BUCKET.get(part.key);
            await writer.write(new Uint8Array(await obj.arrayBuffer()));
        }
        await writer.close();
        await putPromise;
    } catch (err) {
        await writer.abort(err).catch(() => {});
        throw err;
    }
    await env.BUCKET.delete(parts.map(p => p.key));

    return json({ key, url: publicUrl(key) });
}

export { handleChunkUpload };
