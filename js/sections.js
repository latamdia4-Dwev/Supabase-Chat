// js/sections.js
// Lógica compartida por el chat general, los mensajes privados y las notas:
//  - clasificar contenido (imagen / video / enlace)
//  - separadores de sección (con colapsar/expandir)
//  - barra de filtros (tipo de medio + búsqueda + sección)
//  - popover para agregar un separador con título opcional
// Se carga después de msg-utils.js (usa MESSAGE_URL_REGEX, isVideoUrl, etc.).

// ── CLASIFICACIÓN DE CONTENIDO ──────────────────────────────────────────
const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov|m4v)$/i;
const VIDEO_HOST_RE = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|twitch\.tv)\//i;

function extractMessageUrls(text) {
    if (!text) return [];
    const found = text.match(MESSAGE_URL_REGEX) || [];
    return found.map(raw => splitUrlTrailingPunctuation(raw).url).filter(Boolean);
}

function normalizeUrl(url) {
    return /^www\./i.test(url) ? 'https://' + url : url;
}

// 'image' | 'video' | 'link'
function classifyUrl(url) {
    const path = url.split(/[?#]/)[0];
    if (IMAGE_EXT_RE.test(path)) return 'image';
    if (VIDEO_EXT_RE.test(path) || VIDEO_HOST_RE.test(url)) return 'video';
    return 'link';
}

function classifyContent(text, mediaUrl) {
    const flags = { image: false, video: false, link: false };
    if (mediaUrl) {
        if (isVideoUrl(mediaUrl)) flags.video = true;
        else flags.image = true;
    }
    extractMessageUrls(text).forEach(url => {
        flags.link = true;
        const kind = classifyUrl(url);
        if (kind === 'image') flags.image = true;
        else if (kind === 'video') flags.video = true;
    });
    return flags;
}

// Marca un elemento (burbuja o bloque de nota) para que los filtros lo reconozcan.
function tagSectionItem(el, { text, mediaUrl, searchExtra }) {
    const f = classifyContent(text, mediaUrl);
    el.dataset.secKind = 'item';
    if (f.image) el.dataset.hasImage = '1';
    if (f.video) el.dataset.hasVideo = '1';
    if (f.link) el.dataset.hasLink = '1';
    el.dataset.secSearch = `${searchExtra || ''} ${text || ''}`.toLowerCase();
}

// ── SEPARADORES ─────────────────────────────────────────────────────────
// Línea de texto equivalente (para las notas, donde el cuerpo es texto plano).
const SEPARATOR_LINE_REGEX = /^\*{3,}\s*(.*?)\s*\*{3,}$/;

function buildSeparatorLine(title) {
    const t = (title || '').trim();
    return t ? `**************** ${t} ****************` : '*'.repeat(36);
}

function parseSeparatorLine(line) {
    const m = SEPARATOR_LINE_REGEX.exec(line.trim());
    return m ? { title: m[1] } : null;
}

// onModerate (opcional): botón ×/↺ para ocultar/restaurar (solo admin).
function buildSeparatorElement({ id, title, hidden, onModerate, moderateTitle }) {
    const el = document.createElement('div');
    el.className = 'section-separator' + (hidden ? ' msg-deleted' : '');
    el.dataset.secKind = 'separator';
    el.dataset.secId = String(id);
    el.dataset.secTitle = title || '';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sep-toggle';
    toggle.textContent = '▼';
    toggle.title = 'Colapsar / expandir esta sección';
    el.appendChild(toggle);

    const starsLeft = document.createElement('span');
    starsLeft.className = 'sep-stars';
    starsLeft.textContent = '*'.repeat(80);
    el.appendChild(starsLeft);

    if (title) {
        const label = document.createElement('span');
        label.className = 'sep-title';
        label.textContent = title;
        el.appendChild(label);
        const starsRight = document.createElement('span');
        starsRight.className = 'sep-stars';
        starsRight.textContent = '*'.repeat(80);
        el.appendChild(starsRight);
    }

    if (typeof onModerate === 'function') {
        const mod = document.createElement('button');
        mod.type = 'button';
        mod.className = 'sep-mod';
        mod.textContent = hidden ? '↺' : '×';
        mod.title = moderateTitle || 'Ocultar separador';
        mod.addEventListener('click', onModerate);
        el.appendChild(mod);
    }
    return el;
}

// ── POPOVER "AGREGAR SEPARADOR" (título opcional) ───────────────────────
let activeSeparatorPopover = null;

function closeSeparatorPrompt() {
    if (activeSeparatorPopover) {
        activeSeparatorPopover.cleanup();
        activeSeparatorPopover.el.remove();
        activeSeparatorPopover = null;
    }
}

function openSeparatorPrompt(anchorBtn, onConfirm) {
    closeSeparatorPrompt();
    const pop = document.createElement('div');
    pop.className = 'separator-popover';

    const label = document.createElement('label');
    label.textContent = 'Título de la sección (opcional)';
    pop.appendChild(label);

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 60;
    input.placeholder = 'Ej. Sección 1, Ideas… (vacío = sin título)';
    pop.appendChild(input);

    const row = document.createElement('div');
    row.className = 'separator-popover-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancelar';
    cancel.className = 'sep-pop-cancel';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = 'Insertar';
    ok.className = 'sep-pop-ok';
    row.appendChild(cancel);
    row.appendChild(ok);
    pop.appendChild(row);

    document.body.appendChild(pop);

    const rect = anchorBtn.getBoundingClientRect();
    const width = 270;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    let top = rect.top - pop.offsetHeight - 8;
    if (top < 8) top = rect.bottom + 8;
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;

    const confirm = () => {
        const title = input.value.trim();
        closeSeparatorPrompt();
        onConfirm(title);
    };
    ok.addEventListener('click', confirm);
    cancel.addEventListener('click', closeSeparatorPrompt);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirm(); }
        else if (e.key === 'Escape') { e.preventDefault(); closeSeparatorPrompt(); }
    });

    // mousedown (no click) y con retraso, para que el clic que abre el popover no lo cierre
    const outside = (e) => {
        if (!pop.contains(e.target) && e.target !== anchorBtn) closeSeparatorPrompt();
    };
    const timer = setTimeout(() => document.addEventListener('mousedown', outside), 0);
    activeSeparatorPopover = {
        el: pop,
        cleanup: () => { clearTimeout(timer); document.removeEventListener('mousedown', outside); }
    };
    input.focus();
}

// ── RESALTADO DE BÚSQUEDA (texto en amarillo) ───────────────────────────
// Recorre solo los nodos de texto visibles; los cuadros de texto (edición) no se pueden resaltar.
function clearSearchHighlights(root) {
    const marks = root.querySelectorAll('mark.sec-hl');
    if (!marks.length) return;
    marks.forEach(m => m.replaceWith(document.createTextNode(m.textContent)));
    root.normalize();
}

function highlightSearchMatches(root, term) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement && n.parentElement.closest('textarea, input, script, style, mark.sec-hl'))
            ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const found = [];
    while (walker.nextNode()) found.push(walker.currentNode);
    found.forEach(node => {
        const text = node.nodeValue;
        const low = text.toLowerCase();
        let idx = low.indexOf(term);
        if (idx < 0) return;
        const frag = document.createDocumentFragment();
        let last = 0;
        while (idx >= 0) {
            frag.append(text.slice(last, idx));
            const mark = document.createElement('mark');
            mark.className = 'sec-hl';
            mark.textContent = text.slice(idx, idx + term.length);
            frag.append(mark);
            last = idx + term.length;
            idx = low.indexOf(term, last);
        }
        frag.append(text.slice(last));
        node.replaceWith(frag);
    });
}

// ── BARRA DE FILTROS + CONTROLADOR ──────────────────────────────────────
// 'container' es el elemento cuyos hijos con data-sec-kind (item|separator)
// se filtran. Las secciones se calculan por orden en el DOM, así que funciona
// igual al cargar mensajes antiguos (prepend) o nuevos (append).
const SECTION_MEDIA_FILTERS = [
    ['all', 'Todos'],
    ['image', '🖼️ Imágenes'],
    ['video', '🎬 Videos'],
    ['link', '🔗 Enlaces']
];
const SECTION_MEDIA_DATA_KEY = { image: 'hasImage', video: 'hasVideo', link: 'hasLink' };

function createSectionController(container) {
    const state = { media: 'all', search: '', section: 'all', collapsed: new Set() };

    const bar = document.createElement('div');
    bar.className = 'sec-filter-bar';

    const chipEls = {};
    SECTION_MEDIA_FILTERS.forEach(([key, text]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sec-chip' + (key === 'all' ? ' active' : '');
        chip.textContent = text;
        chip.addEventListener('click', () => {
            state.media = key;
            Object.entries(chipEls).forEach(([k, el]) => el.classList.toggle('active', k === key));
            apply();
        });
        chipEls[key] = chip;
        bar.appendChild(chip);
    });

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'sec-search';
    searchInput.placeholder = '🔎 Buscar…';
    let searchTimer = null;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { state.search = searchInput.value; apply(); }, 150);
    });
    bar.appendChild(searchInput);

    const select = document.createElement('select');
    select.className = 'sec-section-select';
    select.title = 'Filtrar por sección';
    select.addEventListener('change', () => { state.section = select.value; apply(); });
    bar.appendChild(select);

    // Contraer / desplegar todas las secciones de una vez
    const foldWrap = document.createElement('span');
    foldWrap.className = 'sec-fold-wrap';
    const collapseAllBtn = document.createElement('button');
    collapseAllBtn.type = 'button';
    collapseAllBtn.className = 'sec-chip';
    collapseAllBtn.textContent = '▶ Contraer todo';
    collapseAllBtn.title = 'Contraer todas las secciones';
    const expandAllBtn = document.createElement('button');
    expandAllBtn.type = 'button';
    expandAllBtn.className = 'sec-chip';
    expandAllBtn.textContent = '▼ Desplegar todo';
    expandAllBtn.title = 'Desplegar todas las secciones';
    foldWrap.append(collapseAllBtn, expandAllBtn);
    bar.appendChild(foldWrap);
    collapseAllBtn.addEventListener('click', () => {
        container.querySelectorAll('.section-separator').forEach(s => state.collapsed.add(s.dataset.secId));
        apply();
    });
    expandAllBtn.addEventListener('click', () => { state.collapsed.clear(); apply(); });

    const countEl = document.createElement('span');
    countEl.className = 'sec-count';
    bar.appendChild(countEl);

    function rebuildSelect(sections, hasPre) {
        const options = [['all', 'Todas las secciones']];
        if (hasPre) options.push(['0', 'Inicio (antes del 1.er separador)']);
        sections.forEach(s => options.push([String(s.idx), s.title]));
        const signature = options.map(o => o.join('=')).join('|');
        if (select.dataset.sig !== signature) {
            select.dataset.sig = signature;
            select.innerHTML = '';
            options.forEach(([value, text]) => {
                const opt = document.createElement('option');
                opt.value = value;
                opt.textContent = text;
                select.appendChild(opt);
            });
        }
        if (!options.some(o => o[0] === state.section)) state.section = 'all';
        select.value = state.section;
        select.style.display = sections.length ? '' : 'none';
    }

    function apply() {
        const nodes = Array.from(container.children).filter(el => el.dataset && el.dataset.secKind);
        clearSearchHighlights(container);

        // 1) Asigna a cada elemento su sección (los separadores abren una nueva)
        let idx = 0, untitled = 0, hasPre = false;
        const sections = [];
        nodes.forEach(el => {
            if (el.dataset.secKind === 'separator') {
                idx++;
                const title = (el.dataset.secTitle || '').trim();
                sections.push({ idx, title: title || `Sección sin título ${++untitled}` });
            } else if (idx === 0) {
                hasPre = true;
            }
            el.dataset.secIdx = String(idx);
        });
        rebuildSelect(sections, hasPre && sections.length > 0);

        // 2) Calcula visibilidad
        const term = state.search.trim().toLowerCase();
        const mediaActive = state.media !== 'all' || !!term;
        const secActive = state.section !== 'all';
        const filtering = mediaActive || secActive;
        const wantIdx = secActive ? Number(state.section) : null;

        const collapsedIdx = new Set();
        nodes.forEach(el => {
            if (el.dataset.secKind === 'separator' && state.collapsed.has(el.dataset.secId)) {
                collapsedIdx.add(Number(el.dataset.secIdx));
            }
        });

        const sectionHasVisible = {};
        let shown = 0, total = 0;
        nodes.forEach(el => {
            if (el.dataset.secKind !== 'item') return;
            total++;
            const i = Number(el.dataset.secIdx);
            let ok = true;
            if (secActive && i !== wantIdx) ok = false;
            if (ok && state.media !== 'all') ok = el.dataset[SECTION_MEDIA_DATA_KEY[state.media]] === '1';
            if (ok && term) ok = (el.dataset.secSearch || '').includes(term);
            // Colapsar solo aplica en la vista normal (sin filtros activos)
            if (ok && !filtering && collapsedIdx.has(i)) ok = false;
            el.classList.toggle('sec-hidden', !ok);
            if (ok) { sectionHasVisible[i] = true; shown++; }
        });

        nodes.forEach(el => {
            if (el.dataset.secKind !== 'separator') return;
            const i = Number(el.dataset.secIdx);
            let visible = true;
            if (secActive && i !== wantIdx) visible = false;
            if (visible && mediaActive && !sectionHasVisible[i]) visible = false;
            el.classList.toggle('sec-hidden', !visible);
            const toggle = el.querySelector('.sep-toggle');
            if (toggle) toggle.textContent = state.collapsed.has(el.dataset.secId) ? '▶' : '▼';
        });

        if (term) nodes.forEach(el => {
            if (el.dataset.secKind === 'item' && !el.classList.contains('sec-hidden')) highlightSearchMatches(el, term);
        });

        countEl.textContent = filtering ? `${shown} de ${total}` : '';
        foldWrap.style.display = sections.length ? '' : 'none';
    }

    let applyTimer = null;
    function scheduleApply() {
        if (applyTimer) return;
        applyTimer = setTimeout(() => { applyTimer = null; apply(); }, 0);
    }

    function reset() {
        state.media = 'all';
        state.search = '';
        state.section = 'all';
        state.collapsed.clear();
        searchInput.value = '';
        Object.entries(chipEls).forEach(([k, el]) => el.classList.toggle('active', k === 'all'));
        apply();
    }

    // Colapsar / expandir (delegación: sirve para separadores añadidos luego)
    container.addEventListener('click', (e) => {
        const btn = e.target.closest('.sep-toggle');
        if (!btn || !container.contains(btn)) return;
        const sep = btn.closest('.section-separator');
        if (!sep) return;
        const id = sep.dataset.secId;
        if (state.collapsed.has(id)) state.collapsed.delete(id);
        else state.collapsed.add(id);
        apply();
    });

    return { bar, apply, scheduleApply, reset, state };
}
