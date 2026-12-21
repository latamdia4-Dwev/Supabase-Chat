# Changelog — Supabase Chat Pro

Todos los cambios notables del proyecto se registran aquí, del más reciente
al más antiguo. Formato libre, en español, pensado para que cualquiera
(no solo quien programó) entienda qué cambió y por qué.

## 2026-12-21 — v2.7.0 (correcciones)

> Para que la música se actualice sola, ejecutar **una vez** en Supabase: `alter publication supabase_realtime add table public.music_tracks;`

- Notas: también reciben separador al inicio las notas que tenían texto antes del primer separador (antes solo las que no tenían ninguno).
- Música: la lista se recarga sola cuando se agrega, cambia o borra una canción en la base de datos (si el panel está abierto y no estás seleccionando ni en la papelera), y al reabrir el panel. La canción que suena conserva su lugar para "siguiente".
- `index.html`: versión de los scripts a `?v=20261221` para que el navegador no use los archivos viejos en caché.
- Por defecto: vista Pantalla completa y notas ordenadas por última modificación.

## 2026-12-20 — v2.7.0

> Recomendado: ejecutar **una vez** `sql/separator_delete.sql` en Supabase y agregar `cloudflare-worker/chunked-upload.js` al Worker de R2 (instrucciones dentro del archivo). Sin eso todo sigue funcionando: el separador se oculta en vez de borrarse y los videos se suben en una sola petición.

### 📒 Notas: copiar, búsqueda marcada y tamaño de medios
- Cada separador tiene 📋 (copia solo lo que está dentro de la sección) y 📋+ (copia la sección con su línea de separador). 📋 Copiar nota copia la nota completa con sus separadores.
- Las notas viejas sin separador reciben uno al inicio al abrirlas (el texto no cambia).
- Las búsquedas (chat, notas y lista de notas) resaltan en amarillo el texto encontrado. En el cuadro de edición de una nota no se puede resaltar; usa la vista de lectura.
- Selector de tamaño de imágenes y videos en las notas: pequeño, mediano o grande (se guarda en el navegador).
- Videos por fragmentos: los datos de cada fragmento van en la URL (`/upload/chunk?kind=&id=&i=&n=&type=`) en vez de cabeceras nuevas, para evitar el preflight de CORS que algunas redes bloquean. **Hay que actualizar la ruta en el Worker** (ver `cloudflare-worker/chunked-upload.js`).

### 🎬 Pegar videos en notas
- Ctrl+V de videos copiados en el Explorador ya funciona: Windows no le da tipo a `.mkv`/`.mov`/`.avi`, así que ahora se deduce por la extensión (`asMediaFile()` en `msg-utils.js`). Se leen todos los archivos pegados (`clipboardData.files`), no solo el primero.
- Las subidas a una nota van en fila: varias pegadas seguidas se insertan en orden y el progreso muestra `Subiendo nombre (2/3)… 45%`. En modo Enfoque la barra queda visible mientras sube.
- Si un archivo falla, los demás siguen y al final se avisa cuáles fallaron. Si cambias de nota durante la subida, el medio va a la nota original. Cerrar la pestaña con subidas a medias pide confirmación.
- Videos que el navegador no reproduce muestran un enlace para abrir o descargar.
- Especificación: `docs/especificacion-pegado-videos-notas-v2.md` (la original en `docs/especificacion_pegado_videos_notas.md`).

### 🧭 Navegación, notas y reproductor (segunda entrega)
- 🗨️ en el header vuelve al chat general de un clic, cerrando Notas, Privados, Música y Juegos. Abrir Privados o Notas también cierra la otra vista (antes quedaban encimadas).
- Notas: **⤢ Enfoque** muestra solo la nota a pantalla completa. La lista de notas y las barras superiores aparecen al pasar el cursor por el borde izquierdo o superior; Esc o ⤡ salen del modo.
- 📌 en el header auto-oculta la barra superior: reaparece al pasar el cursor por el borde de arriba de la ventana.
- Reproductor: Aleatorio y Repetir tienen estado claro (fondo de acento, punto debajo, "1" en repetir una pista) y tooltips con su estado.

### 🔧 Correcciones de la segunda entrega
- Ventana baja o angosta con el reproductor: el header (Chat, Privados, Notas, Música…) queda pegado arriba aunque la página se desplace, y las barras del reproductor van justo debajo. Antes el header se iba con el scroll.
- 📌 Barra oculta: ahora es fija al borde de la ventana y aparece siempre al tocar el borde superior (mouse o dedo); se esconde al salir de ella. Antes, fuera de Pantalla completa quedaba un hueco entre el borde y la barra y a veces no aparecía.
- Notas: los bloques de texto usan todo el ancho (antes se cortaban en ~75 caracteres y quedaba un vacío a la derecha). Zonas de los bordes del modo Enfoque más anchas (16px).
- El botón Enviar ya no se corta.

### 📋 Especificación v2 y casos límite
- Nueva `docs/especificacion-ui-v2.md`: la especificación de esta entrega con criterios de aceptación, orden de capas y casos de táctil, teclado y ventanas chicas. La original queda en `docs/mejoras_ui_notas_navegacion_reproductor.md`.
- Teclado: con `Tab` la barra auto-oculta y las barras del modo Enfoque aparecen y no se esconden mientras tienen el foco (por ejemplo, al escribir el título de la nota).
- Cerrar Notas sale del modo Enfoque.
- Pantalla completa: las burbujas del chat llegan al 85% del ancho (antes 75 caracteres).
- Con "reducir movimiento" activado en el sistema, las barras aparecen sin animación.
- Música en ventana baja: al bajar por una lista larga de canciones, el menú y el reproductor se quedan arriba. El contenedor del chat ahora crece con la lista; antes tenía alto fijo y el sticky se soltaba al pasar su borde. La barra de filtros del chat ya no aparece debajo de la lista.

### 🖥️ Pantalla completa (vista tipo WhatsApp Web)
- Nueva opción **Pantalla completa** en el selector del header: el chat ocupa el 100% del ancho y alto, sin márgenes. La preferencia se guarda en `localStorage` (`chatWidthMode`).
- El selector de ancho no tenía código que lo aplicara: ahora `applyChatWidthMode()` en `ui.js` maneja Compacto / Cómodo / Amplio / Pantalla completa.
- Barra lateral izquierda fija (desde 768px): accesos a 📒 Notas y 💬 Mensajes privados, "Último mensaje" y la lista de secciones del chat (un clic lleva al separador).
- En Notas y Mensajes privados se ve la lista a la izquierda y la nota / conversación abierta a la derecha al mismo tiempo.

### ↔️ Sin desbordamiento horizontal con el panel de música
- Antes el panel lateral salía a la derecha del chat aunque no cupiera y aparecía barra de desplazamiento horizontal. Ahora `canUseMusicSidebar()` solo lo pone al costado si entra entero en la ventana; si no, se abre encima del chat. En Pantalla completa va dentro del chat a la derecha y el chat se angosta.
- `body` con `overflow-x: hidden` como respaldo.

### ⬇️ Chat desde el último mensaje
- La vista se mantiene pegada al final mientras estés abajo, aunque las fotos/videos terminen de cargar después o la barra de filtros cambie de alto (`keepScrollPinnedToBottom` en `msg-utils.js`).
- Mensajes privados: se cargaban los 200 mensajes **más antiguos**; ahora los 200 más recientes.
- "Cargar mensajes anteriores ↑" sigue igual (conserva la posición de lectura).

### ✂️ Eliminar separadores del chat
- Botón × en cada separador (usuarios con cuenta y admin): borra solo la fila del separador; los mensajes de antes y después no se tocan. Sin la política de `sql/separator_delete.sql` lo oculta (`hidden = true`).

### 📒 Notas
- Toda nota nueva empieza con un separador y se abre en modo edición, lista para escribir debajo.
- **Agregar separador** ya no corta el texto en el cursor: agrega un bloque nuevo y vacío justo debajo de la sección activa (o al final).
- Imágenes y videos: ➕ Adjuntar, pegar (Ctrl+V), **arrastrar y soltar** sobre la nota, y pegar un enlace directo (`.jpg`, `.png`, `.mp4`…) los inserta como medio. En modo edición se ve una vista previa bajo cada bloque.
- Filtros de la lista: carpeta, con multimedia / imágenes / videos, notas ocultas y orden por modificación o creación. Las tarjetas muestran 🖼️/🎬 si la nota tiene medios.
- Dentro de la nota, los filtros Imágenes/Videos reconocen los medios adjuntos (`[[imagen:]]` / `[[video:]]`) también en modo edición.

### 📦 Videos por fragmentos (redes restringidas)
- Los videos (chat, mensajes privados y notas) se parten con `file.slice()` en bloques de 1 MB y se envían uno por uno a `POST /upload/chunk` con `X-File-Id`, `X-Chunk-Index` y `X-Total-Chunks`; cada bloque se reintenta hasta 3 veces. El Worker los junta en orden y guarda el archivo idéntico (sin recomprimir). Progreso en % en el botón Enviar / estado de la nota.
- Si el Worker todavía no tiene la ruta (404), se usa la subida normal.
- La alternativa por WebSockets/WebRTC (3.2) no se implementó.

## 2026-12-03 — v2.6.0

> Requiere ejecutar **una vez** `sql/notes_and_sections.sql` en Supabase (SQL Editor). Es idempotente.

### 📐 Ancho del chat y legibilidad
- Selector en el header: **Compacto** (480px), **Cómodo** (850px, por defecto) y **Amplio** (1200px); se guarda en `localStorage` (`chatWidthMode`). Por debajo de 768px el chat ocupa el 100% y el selector se oculta.
- Burbujas: `white-space: pre-wrap`, `overflow-wrap: break-word` y `max-width: min(80%, 75ch)`.
- El panel lateral de música solo sale al costado si queda espacio a la derecha del chat centrado (`canUseMusicSidebar()` en `ui.js`); si no, se abre encima como siempre.

### 📒 Notas personales (nuevo)
- Botón 📒 en el header (solo con cuenta personal). Notas con título, carpeta y cuerpo; agrupadas por carpeta; autoguardado a los 2 s.
- Ocultar sin borrar: `is_hidden = true`; interruptor "Mostrar notas ocultas" para verlas y restaurarlas. La tabla no tiene política de DELETE.
- Las "Notas personales" por mensajes (📝 dentro de 💬) siguen funcionando.

### ➖ Separadores de sección
- Botón ➖ junto al cuadro de texto (chat y mensajes privados) y en el editor de notas: popover con título opcional. Chat/DM guardan una fila `type = 'separator'` con `title`; en notas se escribe la línea `**************** Título ****************` en el texto.
- Cada separador abre una sección que dura hasta el siguiente; flecha ▼/▶ para colapsar/expandir.

### 🔎 Filtros
- Barra con Todos / Imágenes / Videos / Enlaces + buscador + selector de sección (los sin título se numeran "Sección sin título N"). Se combinan entre sí. Actúan sobre lo ya cargado en pantalla (no consultan la base de datos).
- **Contraer todo / Desplegar todo** en la barra de filtros (chat, mensajes privados y notas).
- Notas: el editor ahora es por bloques, los separadores se ven como barras también al editar (renombrar con ✏️, quitar con ×; el texto se conserva); se pueden adjuntar imágenes y videos (➕ Adjuntar o pegar) y se guardan en la nota como `[[imagen:URL]]` / `[[video:URL]]`; sin barra de desplazamiento horizontal.
- Archivos nuevos: `js/sections.js` (compartido), `js/notes.js`, `sql/notes_and_sections.sql`.

## 2026-11-12 — v2.5.1

### 🐛 Envío del mensaje pendiente al cerrar sesión o apagar el equipo
- Causa: al cerrar sesión el token en memoria se borraba antes del envío, y al apagar el equipo `pagehide` nunca se dispara.
- Cerrar sesión (🙈): ahora envía el texto pendiente (`sendDraftBeforeLogout`) antes de `signOut()`.
- Respaldo en `localStorage` (`pendingChatDraft`) mientras se escribe y en `visibilitychange`; si no llegó a enviarse (apagado, cierre brusco, fallo de red), se envía en el siguiente inicio de sesión del mismo usuario (`recoverPendingDraft`, llamado desde `finishLogin`). Se limpia al enviar normalmente o al vaciar el campo.
- Limitación: con el equipo apagado no se puede enviar nada; el mensaje sale al volver a iniciar sesión.
- localStorage no es fiable si el navegador lo borra al cerrarse: el respaldo principal pasa a la base de datos (tabla `pending_drafts`, una fila por usuario con RLS; ver `sql/pending_drafts.sql`, ejecutar una vez en Supabase). Se sincroniza 3 s después de dejar de escribir y al pasar la pestaña a segundo plano, así que a lo más se pierden los últimos segundos escritos. Al iniciar sesión se reclama la fila con `delete ... returning` para que dos dispositivos no lo envíen dos veces; si el envío falla, se vuelve a guardar. localStorage queda como respaldo secundario si la tabla no existe o no hay red.

### 🔗 Enlaces clicables en el chat y en mensajes privados
- Los enlaces `http(s)://` y `www.` en los mensajes se vuelven clicables y abren en una pestaña nueva (`rel="noopener noreferrer"`). Se construyen con nodos DOM (sin `innerHTML`) y solo se aceptan esos esquemas. Se quita la puntuación final ("mira https://a.com.") y funcionan también dentro de los bloques monoespaciados.

## 2026-11-11 — v2.5.0

### ⚙️ Página de Opciones (botón ⚙️ del header)
- **Volumen**: el volumen inicial ahora es 10 por defecto. Al mover ese control también cambia el volumen del reproductor al instante. Casilla opcional para recordar el último volumen usado (desactivada por defecto).
- **Colores**: color de acento, mensajes enviados y recibidos, fondo del chat, encabezado y fondo de la página, con botón para restablecerlos. Para que el acento funcione, el verde fijo `#3ecf8e` del CSS y de los JS pasó a la variable `--accent` (con `--accent-rgb` para las transparencias).
- **Texto**: tamaño del texto de los mensajes (variable `--msg-font-size`).
- **Álbumes ocultos**: botón para mostrar todos de una vez.
- **Restablecer**: vuelve todas las opciones a su valor original.
- **Guardado**: todo en el navegador (`localStorage`, clave `chatOptions`), sin tocar la base de datos.

### 📋 Textos pegados
- Antes se recortaban los espacios del inicio y se perdía la estructura. Ahora solo se quitan las líneas vacías al inicio y los espacios al final (`normalizeMessageText` en `js/msg-utils.js`).
- Si el texto trae sangrías, tabulaciones o columnas, se muestra en bloque monoespaciado con scroll horizontal (`.msg-pre`). Aplica al chat, a los mensajes privados y al envío automático al cerrar la pestaña.

### 🙈 Álbumes ocultos
- Cada álbum tiene un botón 🙈 para ocultarlo ("Sin álbum" no se oculta).
- Los ocultos pasan a la sección plegable "🙈 Álbumes ocultos (n)" al final, después de "Sin álbum"; ahí cada uno tiene 👁 para volver a mostrarlo.
- La lista se guarda por usuario (`hiddenAlbums:<id>`), solo en ese navegador; no viaja a otros dispositivos.

### 🧭 Menú personalizable (⚙️ > Menú)
- Cada botón del header (⚙️ 💬 🎮 🎵 ☀️ 🙈) se puede mover al header, al lateral izquierdo (pegado al chat, debajo de ℹ️) o al derecho (borde de la ventana, debajo del control de brillo), de forma individual o todos a la vez. El control de brillo 🌙 puede ir arriba a la derecha o a la izquierda.
- En ventanas angostas, sin espacio a los lados, los botones vuelven al header automáticamente. Con el chat bloqueado, los botones de los laterales se ocultan.
- Se guarda en `chatOptions.menu` y se restablece con "Restablecer todas las opciones".

### 🧭 Paneles
- **Un solo panel a la vez**: abrir 💬, 🎮, 🎵 o ⚙️ cierra el que estaba abierto, y 💬 también cierra su panel si ya está abierto. En pantalla ancha y alta (≥ 960 px de ancho y > 700 px de alto), donde la música es panel lateral, no se cierra nada.
- **Header siempre visible**: mensajes privados, juegos y opciones empiezan debajo del header y de la barra de reproducción (variable `--panel-top`, calculada con `ResizeObserver`).

### 💬 Imágenes y videos en mensajes privados
- Botón ➕, vista previa de los archivos en cola, envío con `uploadToR2('chat', …)` y pegado (Ctrl+V) igual que en el chat general. Los videos se muestran con reproductor y las imágenes se abren con zoom.
- Los archivos ya enviados salen de la cola, así un reintento tras un fallo no duplica mensajes.

## 2026-11-08 — v2.4.1

### 🎧 Reubicación Ergonómica del Conversor y Precarga Inteligente de Música (Buffer ±3 canciones)
- **Limpieza de la cabecera del chat**: Se eliminó el botón invasivo de la barra superior (`chat-header`), evitando el solapamiento del badge `@Marko` sobre el título "Supabase Chat Pro" y devolviendo el espaciado original a los iconos.
- **Botón integrado en Panel de Música**: Se ubicó el botón `🎵 Bajar de YouTube` en el panel lateral de música ("Mi música"), justo al lado de `⬆️ Subir archivo`, para que esté accesible exactamente donde el usuario organiza y reproduce sus pistas.
- **Precarga inteligente en caché (Buffer ±3 pistas)**:
  - Al reproducir cualquier canción (ej. pista 10), el sistema descarga y almacena automáticamente en segundo plano (IndexedDB) las 3 canciones anteriores (7, 8, 9) y las 3 canciones posteriores (11, 12, 13).
  - Al presionar siguiente/anterior, la reproducción es instantánea y funciona incluso si se interrumpe la conexión a internet.

## 2026-11-08 — v2.4.0

### 🔗 Integración Single Sign-On (SSO) y Navegación Compartida con el Conversor de YouTube a MP3
- **Botón directo al Conversor con sesión iniciada**: Se agregó el botón `🎵 Conversor` en la barra superior del chat (`chat-header`). Al hacer clic, transfiere de forma segura las credenciales de sesión activa (`access_token` y `refresh_token`) hacia `https://supabase-chat-convierte-audio.onrender.com/`, permitiendo que el usuario ingrese al conversor con su misma cuenta sin tener que volver a iniciar sesión.
- **Auto-login por URL hash**: Si el usuario entra al chat redirigido desde el conversor con tokens en el hash (`#access_token=...&refresh_token=...`), la aplicación restaura la sesión de Supabase Auth automáticamente, carga el nombre de usuario de la tabla `profiles`, oculta la pantalla de bloqueo e ingresa de inmediato, limpiando la barra de direcciones para proteger los tokens.
- **Auto-restauración de sesión persistente**: Al recargar la página, comprueba si existe una sesión previa en Supabase Auth y accede directamente al chat sin bloquear al usuario.
- **Enlace rápido en pantalla de bloqueo**: Enlace directo `🎵 Ir al Conversor de YouTube a MP3` en la pantalla de bienvenida/login.

## 2026-11-05

### ☁️ Audio y video ahora se guardan en Cloudflare R2
- **Las canciones nuevas y las imágenes/videos del chat ya no usan el
  almacenamiento de Supabase** (que se llenó). Ahora se guardan en
  Cloudflare R2, con más espacio gratis. Supabase sigue encargándose del
  login, los mensajes, los mensajes privados y la lista de canciones.
- **Límites nuevos para cuidar el espacio:** canción hasta 40 MB (500 MB
  por persona en total); imagen hasta 10 MB y video hasta 50 MB (300 MB por
  persona en total). Si te pasas, la app te avisa con un mensaje claro.
- Las canciones que ya estaban subidas antes siguen funcionando mientras
  Supabase las tenga disponible.

### 🎵 Canciones repetidas ya no se duplican
- **Si subes una canción que otra persona ya subió** (aunque tenga otro
  nombre), no se guarda otra copia: se agrega directamente a tu lista, con
  tu propio nombre y álbum, y sigue siendo privada hasta que tú la compartas.
  Así el espacio rinde mucho más.

### 🗑️ Papelera de 24 horas en "Mi música"
- **Borrar una canción ahora es más seguro.** Si otra persona todavía la
  tiene, solo se quita de tu lista. Si eras la última persona que la tenía,
  va a una **🗑️ Papelera** (botón nuevo junto a "Seleccionar varias") donde
  puedes **recuperarla con ↺ durante 24 horas**; pasado ese tiempo se borra
  para siempre y se libera el espacio.

## 2026-08-13

### 🎵 Música offline
- **Música compartida ahora se puede descargar para offline.** Antes, el
  botón 📥 (guardar para escuchar sin internet) solo aparecía en tus
  propias canciones ("Mi música"). Ahora también aparece en las canciones
  de otras personas dentro de "Música compartida".
- **La lista ya no desaparece sin conexión.** Si se corta el internet
  estando en "Música compartida", antes se mostraba solo un mensaje de
  error. Ahora, igual que en "Mi música", se sigue viendo la lista de lo
  que ya se descargó para offline.

### ℹ️ Panel "Novedades"
- Nuevo botón **ℹ️** que abre un panel explicando, sin tecnicismos, todo lo
  que el chat sabe hacer (chatear, radio y música, mensajes privados,
  juegos, personalización, etc.). Pensado para cualquier usuario nuevo.
- El botón es flotante y se posiciona automáticamente pegado al borde
  izquierdo de la caja del chat, a la altura del header (junto a la
  llave 🔑) — se recalcula solo si se cambia el tamaño de la ventana.
- El contenido del panel vive en `js/whatsnew.js` (arreglo
  `WHATS_NEW_SECTIONS`): para agregar una función nueva a la lista, basta
  con sumar una línea ahí.

### 🔊 Volumen del reproductor
- **Arreglado:** en ventanas de poca altura (donde el control de volumen
  aparece colapsado y hay que tocar 🔊 para desplegarlo), el primer toque
  muteaba el audio al mismo tiempo que desplegaba el slider. Ahora el
  primer toque solo despliega el control; silenciar/reactivar queda para
  un segundo toque, con el slider ya visible.

---

## Cómo se actualiza este changelog

Cada vez que se haga un cambio en el proyecto (arreglo, función nueva,
ajuste visual, etc.), se agrega una entrada nueva arriba de todo, bajo la
fecha correspondiente (se crea una fecha nueva si cambió el día), con una
descripción breve en el mismo estilo que las de arriba: qué cambió, en
qué parte de la app se nota, y por qué (si no es obvio). No hace falta
detalle técnico de código — esto es para que cualquiera pueda leerlo y
entender qué pasó.
