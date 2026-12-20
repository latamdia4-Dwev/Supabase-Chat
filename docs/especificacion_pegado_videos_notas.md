# Especificación Técnica: Pegado Directo de Videos en Notas (`onPaste`) - Supabase Chat Pro

Este documento detalla la causa raíz por la cual actualmente solo se pueden pegar imágenes en el editor de notas y especifica los cambios técnicos necesarios para habilitar el pegado directo (`Ctrl + V`) y arrastre (*Drag & Drop*) de archivos de video.

---

## 1. Diagnóstico del Problema

### 1.1. Por qué las imágenes sí se pegan y los videos no
* **Filtro restrictivo de tipo MIME:** El manejador actual del evento `paste` solo evalúa archivos cuyo tipo comience con `image/` (ej. `image/png`, `image/jpeg`), descartando o ignorando cualquier archivo con tipo `video/` (ej. `video/mp4`, `video/webm`, `video/quicktime`).
* **Diferencia entre APIs del portapapeles:**
  * La API asíncrona moderna (`navigator.clipboard.read()`) bloquea tipos binarios `video/*` por restricciones de seguridad del navegador.
  * Sin embargo, el **evento nativo `paste` (`event.clipboardData.files` / `event.clipboardData.items`)** **sí recibe el archivo de video completo** cuando el usuario copia el archivo desde su gestor de archivos (Explorador de Windows / Finder con `Ctrl + C`) y lo pega en la página (`Ctrl + V`).
* **Falta de renderizado manual:** A diferencia de los editores enriquecidos que incrustan imágenes en Base64 automáticamente, un video pegado no se inserta solo; requiere interceptar el objeto `File`, generar una vista previa temporal (`Blob URL`) y enviarlo al sistema de subida.

---

## 2. Solución Técnica Requerida

### 2.1. Interceptar `video/*` en el Evento `paste` del Editor de Notas
* Escuchar el evento `paste` tanto en el área de texto de la nota como en el contenedor de la sección activa.
* Inspeccionar `event.clipboardData.files` (y como respaldo `event.clipboardData.items` con `item.kind === 'file'`).
* Si alguno de los archivos detectados cumple `file.type.startsWith('video/')` o `file.type.startsWith('image/')`:
  1. Ejecutar `event.preventDefault()` para evitar que el navegador pegue el nombre del archivo como texto plano o ignore la acción.
  2. Extraer el objeto `File` nativo.
  3. Crear una vista previa inmediata en la interfaz mediante `URL.createObjectURL(file)` renderizada dentro de una etiqueta `<video controls preload="metadata">`.
  4. Iniciar la carga del archivo hacia el servidor utilizando el mecanismo de **subida por fragmentos (*Chunked Upload* de 1–2 MB)** para evitar bloqueos en redes restringidas y preservar la calidad original.
  5. Al finalizar la subida, reemplazar el `Blob URL` temporal por la URL definitiva almacenada en Supabase Storage y guardar la referencia en el bloque de la nota.

### 2.2. Soporte Complementario: Arrastrar y Soltar (*Drag & Drop*)
* Dado que los navegadores no permiten copiar un flujo de video directamente desde otra pestaña web (solo desde el sistema de archivos local), habilitar eventos `dragover` y `drop` sobre el editor de notas.
* Conectar `event.dataTransfer.files` al mismo flujo de procesamiento de `video/*` e `image/*` usado en el evento `paste`.

### 2.3. Manejo de Enlaces de Video Pegados como Texto
* Cuando el usuario copie la URL de un video desde el navegador (`https://.../*.mp4` o enlaces de plataformas) y presione `Ctrl + V` (`clipboardData.getData('text')`), detectar si el texto corresponde a una URL directa de video y ofrecer o renderizar automáticamente su reproductor embebido dentro de la nota.

---

## 3. Flujo de Implementación (Referencia Lógica)

```javascript
editorNota.addEventListener('paste', async (event) => {
  const clipboardData = event.clipboardData || window.clipboardData;
  if (!clipboardData) return;

  const files = Array.from(clipboardData.files || []);
  const mediaFiles = files.filter(
    (file) => file.type.startsWith('image/') || file.type.startsWith('video/')
  );

  if (mediaFiles.length === 0) return;

  // Evita comportamiento por defecto cuando se detectan imágenes o videos
  event.preventDefault();

  for (const file of mediaFiles) {
    if (file.type.startsWith('image/')) {
      await procesarYSubirImagenNota(file);
    } else if (file.type.startsWith('video/')) {
      // 1. Mostrar vista previa instantánea con indicador de progreso
      const tempUrl = URL.createObjectURL(file);
      const bloqueId = insertarPreviewVideoEnNota(tempUrl, file.name);

      // 2. Subir en fragmentos pequeños (1-2 MB) sin pérdida de calidad
      const finalUrl = await subirVideoEnFragmentos(file, (progreso) => {
        actualizarProgresoVideo(bloqueId, progreso);
      });

      // 3. Reemplazar URL temporal por la URL final de almacenamiento y liberar memoria
      confirmarVideoEnNota(bloqueId, finalUrl);
      URL.revokeObjectURL(tempUrl);
    }
  }
});
```

---

## 4. Casos de Prueba (Checklist de Validación)

- [ ] **Copiar archivo local (`Ctrl + C` en Explorador -> `Ctrl + V` en Nota):** El video `.mp4` / `.webm` se detecta, muestra previsualización inmediata con barra de progreso y se guarda correctamente en la nota.
- [ ] **Redes restringidas:** Un video pegado de gran tamaño (> 20 MB) se divide automáticamente en fragmentos de 1–2 MB (`file.slice()`) sin fallar ni perder calidad.
- [ ] **Separadores intactos:** Pegar un video dentro de una sección de la nota lo inserta exclusivamente en ese bloque sin alterar los demás separadores.
- [ ] **Filtro de videos:** Al activar la pestaña `Videos` dentro de la nota, los videos pegados directamente aparecen listados junto con los subidos mediante el botón `+ Adjuntar`.
- [ ] **Drag & Drop:** Arrastrar un archivo de video desde una carpeta hacia la nota ejecuta exactamente el mismo flujo de previsualización y subida por fragmentos.
