// js/whatsnew.js
// Panel "Novedades": explica en lenguaje simple (sin tecnicismos) todo lo
// que el chat sabe hacer hoy, para cualquier persona que lo use. Se abre
// con el botón flotante ℹ️ (arriba a la izquierda). Si se agregan más
// funciones al chat en el futuro, basta con sumar entradas al arreglo
// WHATS_NEW_SECTIONS de abajo.

const WHATS_NEW_SECTIONS = [
    {
        title: '💬 Chatear',
        items: [
            'Manda mensajes de texto normales, con emojis 😀, stickers 🧩 o GIFs 🎞️.',
            'Envía fotos y videos: puedes elegirlos con el botón ➕ o simplemente pegarlos (Ctrl+V) desde el portapapeles.',
            'Toca una foto para verla en grande, con zoom (rueda del mouse) y arrastrando para moverla.',
            'Reacciona a cualquier mensaje con un emoji, tocando el ícono 😊.',
            'El chat carga los mensajes más antiguos automáticamente cuando subes hasta arriba del todo.',
            'Los enlaces (http://, https:// o www.) en el chat y en los mensajes privados son clicables y abren en una pestaña nueva.',
            'Si pegas texto con sangrías, tabulaciones o columnas (código, tablas), se muestra en un bloque de letra monoespaciada con scroll horizontal para conservar su estructura.',
        ],
    },
    {
        title: '🔒 Entrar al chat',
        items: [
            'Modo Invitado: solo con una contraseña compartida, puedes ver el chat pero no escribir.',
            'Mi cuenta: creas tu propio usuario y contraseña para poder chatear, reaccionar y usar mensajes privados.',
            'Por seguridad, la sesión no se guarda: si cierras o recargas la página, hay que volver a iniciar sesión.',
        ],
    },
    {
        title: '💌 Mensajes privados',
        items: [
            'Con tu cuenta personal, puedes escribirle en privado a cualquier otra persona del chat.',
            'También tienes tu propio espacio de "Notas personales", solo para ti.',
            'Envía fotos y videos también en privado: botón ➕ o pegándolos (Ctrl+V). Los videos tienen reproductor y las fotos se abren con zoom.',
            'Solo hay un panel abierto a la vez (💬, 🎮, 🎵 o ⚙️) y el header siempre queda visible para cambiar de uno a otro.',
        ],
    },
    {
        title: '🧭 Orden: notas, secciones y filtros',
        items: [
            'Con 📒 abres tus Notas: cada nota tiene título y carpeta, y se agrupan por carpeta. Nunca se borran: con 🙈 se ocultan y con "Mostrar notas ocultas" las ves y las restauras (♻️).',
            'El botón ➖ agrega un separador de sección (con título opcional) en el chat, en los mensajes privados y en las notas. Todo lo que escribas después queda en esa sección hasta el siguiente separador.',
            'Con la flecha ▼ / ▶ del separador puedes colapsar o expandir su sección.',
            'La barra de arriba filtra por Imágenes, Videos o Enlaces, busca texto y deja ver una sola sección. Los filtros actúan sobre lo que ya está cargado en pantalla.',
            'El selector del header (Compacto / Cómodo / Amplio) cambia el ancho del chat en computadora; en pantallas chicas siempre ocupa todo el ancho.',
        ],
    },
    {
        title: '🎵 Radio y música',
        items: [
            'Radio en vivo: busca y escucha miles de estaciones de radio de internet, gratis.',
            'Música compartida: escucha canciones que otras personas del chat subieron y marcaron como públicas.',
            'Mi música: sube tus propias canciones (privadas por defecto, o compártelas si quieres).',
            'Guarda canciones para escucharlas sin internet: toca 📥 en cualquier canción (tuya o compartida) y quedará disponible offline.',
            'Oculta álbumes con 🙈: pasan a la sección plegable "Álbumes ocultos" al final de la lista, donde los recuperas con 👁. Se guarda por usuario, solo en este navegador.',
            'Controles de reproducción completos: play/pausa, siguiente/anterior, aleatorio, repetir, volumen y una barra para saltar a cualquier momento de la canción.',
        ],
    },
    {
        title: '🎮 Juegos',
        items: [
            'Varios juegos para jugar sin salir del chat: ajedrez, damas, sudoku, sopa de letras, solitario y más.',
            'Incluye juegos para 2 personas en el mismo dispositivo, como Tic-Tac-Toe y Conecta 4.',
        ],
    },
    {
        title: '🌙 A tu gusto',
        items: [
            'Cambia entre modo oscuro y modo claro con un toque.',
            'Baja el brillo de toda la pantalla con el control 🌙 (útil de noche), con nivel ajustable.',
            'Página de Opciones (⚙️): volumen inicial del reproductor (por defecto 10, con opción de recordar el último usado), colores de acento, mensajes, chat, encabezado y página, tamaño del texto, menú (mueve los botones del header a los laterales, todos o uno por uno), mostrar álbumes ocultos y restablecer todo. Se guarda solo en este navegador.',
        ],
    },
];

function buildWhatsNewContent() {
    if (!whatsNewBody) return;
    whatsNewBody.innerHTML = '';

    WHATS_NEW_SECTIONS.forEach(section => {
        const wrap = document.createElement('div');
        wrap.className = 'whatsnew-section';

        const title = document.createElement('div');
        title.className = 'whatsnew-section-title';
        title.textContent = section.title;
        wrap.appendChild(title);

        const list = document.createElement('ul');
        list.className = 'whatsnew-list';
        section.items.forEach(text => {
            const li = document.createElement('li');
            li.textContent = text;
            list.appendChild(li);
        });
        wrap.appendChild(list);

        whatsNewBody.appendChild(wrap);
    });
}

const whatsNewToggleBtn = document.getElementById('whatsNewToggleBtn');
const whatsNewOverlay = document.getElementById('whatsNewOverlay');
const whatsNewCloseBtn = document.getElementById('whatsNewCloseBtn');
const whatsNewBody = document.getElementById('whatsNewBody');

function openWhatsNew() {
    if (!whatsNewOverlay) return;
    if (!whatsNewOverlay.dataset.built) {
        buildWhatsNewContent();
        whatsNewOverlay.dataset.built = '1';
    }
    whatsNewOverlay.classList.add('open');
}

function closeWhatsNew() {
    if (whatsNewOverlay) whatsNewOverlay.classList.remove('open');
}

if (whatsNewToggleBtn) whatsNewToggleBtn.addEventListener('click', openWhatsNew);
if (whatsNewCloseBtn) whatsNewCloseBtn.addEventListener('click', closeWhatsNew);

// Cerrar al hacer clic fuera del cuadro (sobre el fondo oscuro).
if (whatsNewOverlay) {
    whatsNewOverlay.addEventListener('click', (e) => {
        if (e.target === whatsNewOverlay) closeWhatsNew();
    });
}

// Cerrar con ESC, solo si el panel está abierto.
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && whatsNewOverlay && whatsNewOverlay.classList.contains('open')) {
        closeWhatsNew();
    }
});

// ── POSICIÓN DEL BOTÓN FLOTANTE ────────────────────────────────────────
// La caja del chat (.chat-container) va centrada en la pantalla, así que
// no hay una esquina fija donde pegar el botón — se calcula en cada
// momento dónde quedó el borde izquierdo de la caja, a la altura del
// header, y el botón se coloca justo ahí (pegado, como al lado de la
// llave 🔑). Si la pantalla es angosta y no hay espacio a los costados,
// usa el mismo lugar de respaldo que ya usa el control de brillo.
function positionWhatsNewBtn() {
    if (!whatsNewToggleBtn || !chatContainer) return;

    const containerRect = chatContainer.getBoundingClientRect();
    const headerEl = chatContainer.querySelector('.chat-header');
    const headerRect = headerEl ? headerEl.getBoundingClientRect() : containerRect;
    const btnSize = 40;
    const gap = 10;
    const verticalCenter = headerRect.top + (headerRect.height / 2) - (btnSize / 2);

    if (containerRect.left > btnSize + gap + 8) {
        whatsNewToggleBtn.style.left = (containerRect.left - btnSize - gap) + 'px';
        whatsNewToggleBtn.style.top = Math.max(8, verticalCenter) + 'px';
    } else {
        // Pantalla angosta, sin espacio a los costados de la caja.
        whatsNewToggleBtn.style.left = '8px';
        whatsNewToggleBtn.style.top = '62px';
    }
}

window.addEventListener('resize', positionWhatsNewBtn);
window.addEventListener('scroll', positionWhatsNewBtn, { passive: true });
positionWhatsNewBtn();
// El layout del header (fuentes, íconos) puede terminar de asentarse un
// instante después del primer render — recalcula una vez más por las dudas.
setTimeout(positionWhatsNewBtn, 300);
