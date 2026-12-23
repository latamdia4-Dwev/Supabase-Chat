// js/notes.js
// Apartado de Notas personales (botón 📒 del header). Cada nota tiene título,
// carpeta y cuerpo de texto. Las notas NUNCA se borran: "ocultar" solo marca
// is_hidden = true y se pueden ver/restaurar con "Mostrar notas ocultas".
// Requiere sql/notes_and_sections.sql y js/sections.js.

const NOTES_NO_FOLDER = 'Sin carpeta';
const NOTE_AUTOSAVE_MS = 2000;

let notesCache = [];
let notesShowHidden = false;
let notesSearchTerm = '';
let notesFolderFilter = 'all';   // 'all' | '__none__' | nombre de carpeta
let notesMediaFilter = 'all';    // 'all' | 'any' | 'image' | 'video'
let notesSort = 'updated_desc';  // updated_desc | updated_asc | created_desc | created_asc
let currentNote = null;
let noteEditMode = false;
let noteDirty = false;
let noteSaving = false;
let noteAutosaveTimer = null;
let noteSections = null;
let noteSegments = [];   // [{type:'text',text} | {type:'separator',title}] alternados
let noteCursor = null;   // { idx, pos } último cursor en un bloque de texto
const notesUi = {};

// Imágenes/videos subidos a la nota se guardan como una línea: [[imagen:URL]] / [[video:URL]]
const NOTE_MEDIA_TOKEN_RE = /^\[\[(imagen|video):(\S+)\]\]$/;
const NOTES_FOLDER_NONE = '__none__';

// 'image' | 'video' | null para enlaces directos a un archivo (.jpg, .mp4…).
// YouTube y similares no cuentan: no se pueden reproducir en un <video>.
function directMediaKind(url) {
    const path = String(url).split(/[?#]/)[0];
    if (IMAGE_EXT_RE.test(path)) return 'image';
    if (VIDEO_EXT_RE.test(path)) return 'video';
    return null;
}

// Medios de un texto de nota: líneas [[imagen:URL]] / [[video:URL]] y enlaces directos.
function noteMediaInText(text) {
    const media = [];
    (text || '').split('\n').forEach(line => {
        const m = NOTE_MEDIA_TOKEN_RE.exec(line.trim());
        if (m) { media.push({ kind: m[1] === 'video' ? 'video' : 'image', url: m[2] }); return; }
        extractMessageUrls(line).forEach(u => {
            const kind = directMediaKind(u);
            if (kind) media.push({ kind, url: normalizeUrl(u) });
        });
    });
    return media;
}

function stripNoteMediaTokens(text) {
    return (text || '').split('\n').filter(l => !NOTE_MEDIA_TOKEN_RE.test(l.trim())).join('\n');
}

// Marca un bloque para los filtros: los [[imagen:]] / [[video:]] cuentan como
// imagen/video (no como enlace).
function tagNoteItem(el, text) {
    delete el.dataset.hasImage;
    delete el.dataset.hasVideo;
    delete el.dataset.hasLink;
    tagSectionItem(el, { text: stripNoteMediaTokens(text) });
    const media = noteMediaInText(text);
    if (media.some(m => m.kind === 'image')) el.dataset.hasImage = '1';
    if (media.some(m => m.kind === 'video')) el.dataset.hasVideo = '1';
}

function noteHasText(segs) {
    return segs.some(s => s.type === 'text' && s.text.trim());
}

function noteToast(msg, type) {
    if (typeof showToast === 'function') showToast(msg, type);
}

function noteDisplayTitle(note) {
    if (note.title && note.title.trim()) return note.title.trim();
    const firstLine = (note.body || '').split('\n').find(l => l.trim() && !parseSeparatorLine(l));
    return firstLine ? firstLine.trim().slice(0, 50) : 'Nota sin título';
}

function formatNoteDate(iso) {
    const d = iso ? new Date(iso) : new Date();
    return d.toLocaleDateString('es', { day: '2-digit', month: 'short' }) + ' ' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// Cuerpo de texto ⇄ segmentos. Siempre alternan texto / separador / texto…
function parseNoteSegments(body) {
    const segs = [];
    let buf = [];
    (body || '').replace(/\r\n?/g, '\n').split('\n').forEach(line => {
        const sep = parseSeparatorLine(line);
        if (sep) {
            segs.push({ type: 'text', text: buf.join('\n') });
            segs.push({ type: 'separator', title: sep.title });
            buf = [];
        } else buf.push(line);
    });
    segs.push({ type: 'text', text: buf.join('\n') });
    return segs;
}

function serializeNoteSegments(segs) {
    return segs.map(s => (s.type === 'separator' ? buildSeparatorLine(s.title) : s.text)).join('\n');
}

// ── CONSTRUCCIÓN DEL PANEL ──────────────────────────────────────────────
function makeNotesEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
}

function buildNotesPanel() {
    if (!notesPanel || notesUi.built) return;
    notesUi.built = true;

    // Header
    const header = makeNotesEl('div', 'notes-header');
    notesUi.backBtn = makeNotesEl('button', 'notes-icon-btn', '←');
    notesUi.backBtn.type = 'button';
    notesUi.backBtn.style.display = 'none';
    notesUi.title = makeNotesEl('span', 'notes-title', '📒 Notas');
    notesUi.closeBtn = makeNotesEl('button', 'notes-icon-btn', '✕');
    notesUi.closeBtn.type = 'button';
    notesUi.closeBtn.title = 'Cerrar';
    header.append(notesUi.backBtn, notesUi.title, notesUi.closeBtn);

    // Vista lista
    const listView = makeNotesEl('div', 'notes-list-view');
    const toolbar = makeNotesEl('div', 'notes-toolbar');
    notesUi.newBtn = makeNotesEl('button', 'notes-primary-btn', '➕ Nueva nota');
    notesUi.newBtn.type = 'button';
    notesUi.searchInput = makeNotesEl('input', 'notes-search');
    notesUi.searchInput.type = 'search';
    notesUi.searchInput.placeholder = '🔎 Buscar en notas…';
    toolbar.append(notesUi.newBtn, notesUi.searchInput);

    const hiddenRow = makeNotesEl('label', 'notes-hidden-toggle');
    notesUi.hiddenCheck = document.createElement('input');
    notesUi.hiddenCheck.type = 'checkbox';
    hiddenRow.append(notesUi.hiddenCheck, document.createTextNode(' Mostrar notas ocultas'));

    // Filtros de la lista: carpeta, multimedia y orden
    const filterRow = makeNotesEl('div', 'notes-filter-row');
    const makeSelect = (title, options) => {
        const sel = makeNotesEl('select', 'notes-select');
        sel.title = title;
        options.forEach(([value, text]) => {
            const opt = document.createElement('option');
            opt.value = value;
            opt.textContent = text;
            sel.appendChild(opt);
        });
        return sel;
    };
    notesUi.folderFilter = makeSelect('Filtrar por carpeta', [['all', '📁 Todas las carpetas']]);
    notesUi.mediaFilter = makeSelect('Filtrar por multimedia', [
        ['all', '🗂️ Con o sin multimedia'], ['any', '📎 Con multimedia'],
        ['image', '🖼️ Con imágenes'], ['video', '🎬 Con videos']]);
    notesUi.imgSizeSelect = makeSelect('Tamaño de las imágenes y videos de la nota', [
        ['s', '🖼️ Medios pequeños'], ['m', '🖼️ Medios medianos'], ['l', '🖼️ Medios grandes']]);
    notesUi.sortSelect = makeSelect('Ordenar', [
        ['updated_desc', '🕒 Última modificación'], ['updated_asc', '🕒 Modificación (antiguas primero)'],
        ['created_desc', '📅 Fecha de creación'], ['created_asc', '📅 Creación (antiguas primero)']]);
    filterRow.append(notesUi.folderFilter, notesUi.mediaFilter, notesUi.sortSelect, notesUi.imgSizeSelect, hiddenRow);

    notesUi.list = makeNotesEl('div', 'notes-list');
    listView.append(toolbar, filterRow, notesUi.list);
    notesUi.listView = listView;

    // Vista editor
    const editorView = makeNotesEl('div', 'notes-editor-view');
    editorView.style.display = 'none';

    notesUi.titleInput = makeNotesEl('input', 'notes-field');
    notesUi.titleInput.type = 'text';
    notesUi.titleInput.placeholder = 'Título de la nota';
    notesUi.titleInput.maxLength = 120;

    const metaRow = makeNotesEl('div', 'notes-meta-row');
    notesUi.folderInput = makeNotesEl('input', 'notes-field');
    notesUi.folderInput.type = 'text';
    notesUi.folderInput.placeholder = '📁 Carpeta o tema (opcional)';
    notesUi.folderInput.maxLength = 60;
    notesUi.folderInput.setAttribute('list', 'notesFolderList');
    notesUi.folderList = document.createElement('datalist');
    notesUi.folderList.id = 'notesFolderList';
    metaRow.append(notesUi.folderInput, notesUi.folderList);

    const actionRow = makeNotesEl('div', 'notes-action-row');
    notesUi.modeBtn = makeNotesEl('button', 'notes-chip-btn', '✏️ Editar');
    notesUi.modeBtn.type = 'button';
    notesUi.sepBtn = makeNotesEl('button', 'notes-chip-btn', '➖ Agregar separador');
    notesUi.sepBtn.type = 'button';
    notesUi.attachBtn = makeNotesEl('button', 'notes-chip-btn', '➕ Adjuntar');
    notesUi.attachBtn.type = 'button';
    notesUi.attachBtn.title = 'Adjuntar imagen o video a la nota';
    notesUi.fileInput = document.createElement('input');
    notesUi.fileInput.type = 'file';
    notesUi.fileInput.accept = 'image/*,video/*';
    notesUi.fileInput.multiple = true;
    notesUi.fileInput.style.display = 'none';
    notesUi.copyNoteBtn = makeNotesEl('button', 'notes-chip-btn', '📋 Copiar nota');
    notesUi.copyNoteBtn.type = 'button';
    notesUi.copyNoteBtn.title = 'Copiar la nota completa, con sus separadores';
    notesUi.focusBtn = makeNotesEl('button', 'notes-chip-btn', '⤢ Enfoque');
    notesUi.focusBtn.type = 'button';
    notesUi.focusBtn.title = 'Modo enfoque: solo la nota a pantalla completa (Esc para salir)';
    notesUi.saveBtn = makeNotesEl('button', 'notes-primary-btn', '💾 Guardar');
    notesUi.saveBtn.type = 'button';
    notesUi.status = makeNotesEl('span', 'notes-status', '');
    actionRow.append(notesUi.modeBtn, notesUi.sepBtn, notesUi.attachBtn, notesUi.fileInput, notesUi.copyNoteBtn, notesUi.focusBtn, notesUi.saveBtn, notesUi.status);

    notesUi.view = makeNotesEl('div', 'note-view');
    noteSections = createSectionController(notesUi.view);
    // Barras superiores agrupadas: en modo enfoque se ocultan y bajan al pasar el cursor por arriba
    const chrome = makeNotesEl('div', 'notes-chrome');
    chrome.append(notesUi.titleInput, metaRow, actionRow, noteSections.bar);
    editorView.append(makeNotesEl('div', 'notes-edge-top'), chrome, notesUi.view);
    notesUi.editorView = editorView;
    notesUi.focusExitBtn = makeNotesEl('button', 'notes-focus-exit', '⤡');
    notesUi.focusExitBtn.type = 'button';
    notesUi.focusExitBtn.title = 'Salir del modo enfoque (Esc)';

    // .notes-body: en Pantalla completa la lista y la nota abierta se ven lado a lado
    const body = makeNotesEl('div', 'notes-body');
    body.append(makeNotesEl('div', 'notes-edge-left'), listView, editorView);
    notesPanel.append(header, body, notesUi.focusExitBtn);

    // Eventos
    notesUi.closeBtn.addEventListener('click', closeNotesPanel);
    notesUi.backBtn.addEventListener('click', backToNotesList);
    notesUi.newBtn.addEventListener('click', createNote);
    notesUi.searchInput.addEventListener('input', () => {
        notesSearchTerm = notesUi.searchInput.value.trim().toLowerCase();
        renderNotesList();
    });
    notesUi.hiddenCheck.addEventListener('change', () => {
        notesShowHidden = notesUi.hiddenCheck.checked;
        renderNotesList();
    });
    notesUi.folderFilter.addEventListener('change', () => { notesFolderFilter = notesUi.folderFilter.value; renderNotesList(); });
    notesUi.mediaFilter.addEventListener('change', () => { notesMediaFilter = notesUi.mediaFilter.value; renderNotesList(); });
    notesUi.sortSelect.addEventListener('change', () => { notesSort = notesUi.sortSelect.value; renderNotesList(); });
    notesUi.imgSizeSelect.addEventListener('change', () => applyNoteMediaSize(notesUi.imgSizeSelect.value, true));
    notesUi.copyNoteBtn.addEventListener('click', () => copyNoteTextToClipboard(serializeNoteSegments(noteSegments), 'Nota copiada (con separadores)'));
    let storedSize = null;
    try { storedSize = localStorage.getItem(NOTE_MEDIA_SIZE_KEY); } catch (err) { /* sin localStorage */ }
    applyNoteMediaSize(storedSize || 'm', false);
    notesUi.modeBtn.addEventListener('click', () => setNoteMode(noteEditMode ? 'view' : 'edit'));
    notesUi.sepBtn.addEventListener('click', () => {
        openSeparatorPrompt(notesUi.sepBtn, insertSeparatorInNote);
    });
    notesUi.saveBtn.addEventListener('click', () => saveCurrentNote(true));
    notesUi.focusBtn.addEventListener('click', () => setNotesFocus(!notesPanel.classList.contains('notes-focus')));
    notesUi.focusExitBtn.addEventListener('click', () => setNotesFocus(false));
    notesUi.attachBtn.addEventListener('click', () => notesUi.fileInput.click());
    notesUi.fileInput.addEventListener('change', () => {
        const files = Array.from(notesUi.fileInput.files);
        notesUi.fileInput.value = '';
        attachFilesToNote(files);
    });
    // Tras colapsar/expandir, recalcula la altura de los cuadros de texto que estaban ocultos
    notesUi.view.addEventListener('click', () => setTimeout(autosizeNoteTextareas, 0));

    // Arrastrar y soltar imágenes/videos sobre la nota (sobre un cuadro de texto: en ese bloque)
    const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    editorView.addEventListener('dragover', (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        editorView.classList.add('notes-drop-active');
    });
    editorView.addEventListener('dragleave', (e) => {
        if (!editorView.contains(e.relatedTarget)) editorView.classList.remove('notes-drop-active');
    });
    editorView.addEventListener('drop', (e) => {
        editorView.classList.remove('notes-drop-active');
        if (!hasFiles(e) || !e.dataTransfer.files.length) return;
        e.preventDefault();
        const ta = e.target.closest && e.target.closest('textarea[data-seg-idx]');
        if (ta && noteEditMode) noteCursor = { idx: Number(ta.dataset.segIdx), pos: ta.value.length };
        attachFilesToNote(Array.from(e.dataTransfer.files));
    });
    [notesUi.titleInput, notesUi.folderInput].forEach(el => el.addEventListener('input', markNoteDirty));
}

// ── ABRIR / CERRAR ──────────────────────────────────────────────────────
function openNotesPanel() {
    if (isGuest) { alert('Inicia sesión con tu cuenta para usar tus notas.'); return; }
    buildNotesPanel();
    if (typeof closeOtherPanels === 'function') closeOtherPanels('notes');
    notesPanel.style.display = 'flex';
    if (typeof hideDimControls === 'function') hideDimControls('hidden-by-notes');
    showNotesList();
    loadNotes();
}

function closeNotesPanel() {
    if (!notesPanel) return;
    if (noteDirty) saveCurrentNote(false);
    closeSeparatorPrompt();
    setNotesFocus(false);
    notesPanel.style.display = 'none';
    if (typeof showDimControls === 'function') showDimControls('hidden-by-notes');
}

function isNotesPanelOpen() {
    return !!(notesPanel && notesPanel.style.display !== 'none');
}

if (notesToggle) {
    notesToggle.addEventListener('click', () => {
        if (isNotesPanelOpen()) closeNotesPanel();
        else openNotesPanel();
    });
}

// Modo enfoque: la nota ocupa toda la ventana; lista y barras aparecen al pasar el cursor por los bordes
function setNotesFocus(on) {
    if (!notesPanel || !notesUi.built) return;
    const active = !!on && !!currentNote;
    notesPanel.classList.toggle('notes-focus', active);
    notesUi.focusBtn.textContent = active ? '⤡ Salir de enfoque' : '⤢ Enfoque';
}

function showNotesList() {
    setNotesFocus(false);
    notesUi.listView.style.display = 'flex';
    notesUi.editorView.style.display = 'none';
    notesUi.backBtn.style.display = 'none';
    notesUi.title.textContent = '📒 Notas';
    notesPanel.classList.remove('note-open');
    currentNote = null;
    renderNotesList();
}

async function backToNotesList() {
    if (noteDirty) await saveCurrentNote(false);
    closeSeparatorPrompt();
    showNotesList();
}

// ── DATOS ───────────────────────────────────────────────────────────────
async function loadNotes() {
    if (!currentUserId) await refreshCurrentUserId();
    if (!currentUserId) { notesUi.list.textContent = 'No se pudo identificar tu sesión.'; return; }
    notesUi.list.replaceChildren(makeNotesEl('div', 'notes-empty', 'Cargando…'));
    try {
        const { data, error } = await supabaseClient
            .from('notes').select('*')
            .eq('user_id', currentUserId)
            .order('updated_at', { ascending: false });
        if (error) throw error;
        notesCache = data || [];
        renderNotesList(); // en Pantalla completa la lista se ve junto a la nota abierta
    } catch (err) {
        console.error('Error al cargar notas:', err);
        notesUi.list.replaceChildren(makeNotesEl('div', 'notes-empty',
            'No se pudieron cargar las notas (¿ejecutaste sql/notes_and_sections.sql?).'));
    }
}

// Toda nota nueva nace con un primer separador ya creado y listo para escribir debajo.
async function createNote() {
    if (!currentUserId) return;
    if (noteDirty) await saveCurrentNote(false);
    const body = serializeNoteSegments([
        { type: 'text', text: '' }, { type: 'separator', title: '' }, { type: 'text', text: '' }]);
    try {
        const { data, error } = await supabaseClient
            .from('notes').insert([{ user_id: currentUserId, body }]).select().single();
        if (error) throw error;
        notesCache.unshift(data);
        openNote(data);
        focusNoteSegment(noteSegments.length - 1, 0);
    } catch (err) {
        console.error(err);
        alert('No se pudo crear la nota: ' + (err.message || err));
    }
}

async function setNoteHidden(note, hidden) {
    try {
        const { error } = await supabaseClient.from('notes').update({ is_hidden: hidden }).eq('id', note.id);
        if (error) throw error;
        note.is_hidden = hidden;
        renderNotesList();
    } catch (err) {
        console.error(err);
        alert('No se pudo actualizar la nota.');
    }
}

// ── LISTA (agrupada por carpeta) ────────────────────────────────────────
function renderNotesList() {
    if (!notesUi.list) return;
    const term = notesSearchTerm;
    refreshNotesFolderFilter();
    const visible = notesCache.filter(n => {
        if (n.is_hidden && !notesShowHidden) return false;
        const folder = (n.folder || '').trim();
        if (notesFolderFilter === NOTES_FOLDER_NONE && folder) return false;
        if (notesFolderFilter !== 'all' && notesFolderFilter !== NOTES_FOLDER_NONE && folder !== notesFolderFilter) return false;
        if (notesMediaFilter !== 'all') {
            const media = noteMediaInText(n.body);
            if (notesMediaFilter === 'any' && media.length === 0) return false;
            if ((notesMediaFilter === 'image' || notesMediaFilter === 'video') &&
                !media.some(m => m.kind === notesMediaFilter)) return false;
        }
        if (!term) return true;
        return `${n.title} ${n.folder || ''} ${n.body}`.toLowerCase().includes(term);
    });
    const [sortField, sortDir] = notesSort.split('_');
    const field = sortField === 'created' ? 'created_at' : 'updated_at';
    visible.sort((a, b) => {
        const diff = new Date(a[field] || 0) - new Date(b[field] || 0);
        return sortDir === 'asc' ? diff : -diff;
    });

    notesUi.list.replaceChildren();
    if (visible.length === 0) {
        const hiddenCount = notesCache.filter(n => n.is_hidden).length;
        notesUi.list.appendChild(makeNotesEl('div', 'notes-empty',
            notesCache.length === 0
                ? 'Aún no tienes notas. Crea la primera con ➕ Nueva nota.'
                : hiddenCount && !notesShowHidden
                    ? 'No hay notas visibles (tienes notas ocultas: activa "Mostrar notas ocultas").'
                    : 'Sin resultados con estos filtros.'));
        return;
    }

    const groups = new Map();
    visible.forEach(n => {
        const key = (n.folder || '').trim() || NOTES_NO_FOLDER;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(n);
    });
    const names = Array.from(groups.keys()).sort((a, b) => {
        if (a === NOTES_NO_FOLDER) return 1;
        if (b === NOTES_NO_FOLDER) return -1;
        return a.localeCompare(b, 'es');
    });

    names.forEach(name => {
        const details = document.createElement('details');
        details.className = 'notes-folder';
        details.open = true;
        details.appendChild(makeNotesEl('summary', '', `📁 ${name} (${groups.get(name).length})`));
        groups.get(name).forEach(note => details.appendChild(buildNoteCard(note)));
        notesUi.list.appendChild(details);
    });
    if (notesSearchTerm) notesUi.list.querySelectorAll('.note-card').forEach(card => highlightSearchMatches(card, notesSearchTerm));

    // Sugerencias de carpetas para el editor
    notesUi.folderList.replaceChildren();
    const folders = new Set(notesCache.map(n => (n.folder || '').trim()).filter(Boolean));
    folders.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f;
        notesUi.folderList.appendChild(opt);
    });
}

// Opciones del filtro de carpetas, conservando la elegida
function refreshNotesFolderFilter() {
    const sel = notesUi.folderFilter;
    if (!sel) return;
    const folders = Array.from(new Set(notesCache.map(n => (n.folder || '').trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b, 'es'));
    const options = [['all', '📁 Todas las carpetas'], [NOTES_FOLDER_NONE, `📁 ${NOTES_NO_FOLDER}`]]
        .concat(folders.map(f => [f, `📁 ${f}`]));
    const sig = options.map(o => o[0]).join('|');
    if (sel.dataset.sig !== sig) {
        sel.dataset.sig = sig;
        sel.replaceChildren();
        options.forEach(([value, text]) => {
            const opt = document.createElement('option');
            opt.value = value;
            opt.textContent = text;
            sel.appendChild(opt);
        });
    }
    if (!options.some(o => o[0] === notesFolderFilter)) notesFolderFilter = 'all';
    sel.value = notesFolderFilter;
}

function buildNoteCard(note) {
    const card = makeNotesEl('div', 'note-card' + (note.is_hidden ? ' note-card-hidden' : '') +
        (currentNote && currentNote.id === note.id ? ' note-card-active' : ''));
    const main = makeNotesEl('div', 'note-card-main');
    const media = noteMediaInText(note.body);
    const icons = (media.some(m => m.kind === 'image') ? ' 🖼️' : '') + (media.some(m => m.kind === 'video') ? ' 🎬' : '');
    main.appendChild(makeNotesEl('div', 'note-card-title', (note.is_hidden ? '🙈 ' : '') + noteDisplayTitle(note) + icons));
    const snippet = stripNoteMediaTokens(note.body).split('\n').filter(l => l.trim() && !parseSeparatorLine(l)).join(' ').slice(0, 90);
    if (snippet) main.appendChild(makeNotesEl('div', 'note-card-snippet', snippet));
    main.appendChild(makeNotesEl('div', 'note-card-date', formatNoteDate(note.updated_at)));
    main.addEventListener('click', async () => {
        if (currentNote && currentNote.id === note.id) return;
        if (noteDirty) await saveCurrentNote(false);
        openNote(note);
    });

    const hideBtn = makeNotesEl('button', 'note-card-btn', note.is_hidden ? '♻️' : '🙈');
    hideBtn.type = 'button';
    hideBtn.title = note.is_hidden ? 'Restaurar nota' : 'Ocultar nota (no se borra)';
    hideBtn.addEventListener('click', (e) => { e.stopPropagation(); setNoteHidden(note, !note.is_hidden); });

    card.append(main, hideBtn);
    return card;
}

// ── EDITOR ──────────────────────────────────────────────────────────────
// Un solo contenedor (notesUi.view) para los dos modos:
//  - Editar: cada tramo de texto es un cuadro editable y los separadores se
//    ven como barras (se pueden renombrar o quitar), nunca como asteriscos sueltos.
//  - Ver: tramos de texto ya renderizados (enlaces, imágenes, videos).
// Los filtros y "Contraer/Desplegar todo" funcionan en ambos modos.
// Tamaño de imágenes y videos dentro de las notas (pequeño / mediano / grande), guardado en el navegador
const NOTE_MEDIA_SIZE_KEY = 'notesMediaSize';
function applyNoteMediaSize(size, save) {
    if (!['s', 'm', 'l'].includes(size)) size = 'm';
    if (notesPanel) notesPanel.dataset.mediaSize = size;
    if (notesUi.imgSizeSelect) notesUi.imgSizeSelect.value = size;
    if (save) { try { localStorage.setItem(NOTE_MEDIA_SIZE_KEY, size); } catch (err) { /* sin localStorage */ } }
}

// Copia al portapapeles; sin permiso del navegador se avisa en vez de fallar en silencio
function copyNoteTextToClipboard(text, okMsg) {
    const fail = () => alert('No se pudo copiar. Revisa los permisos del portapapeles del navegador.');
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(() => noteToast(okMsg, 'ok'), fail);
        return;
    }
    // Respaldo para páginas sin contexto seguro (http)
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) noteToast(okMsg, 'ok'); else fail();
}

// Copia lo que está dentro de un separador (sin la línea del separador), o la línea con su contenido
function copyNoteSection(i, withSeparator) {
    const seg = noteSegments[i];
    const body = (noteSegments[i + 1] && noteSegments[i + 1].type === 'text') ? noteSegments[i + 1].text : '';
    const text = withSeparator ? buildSeparatorLine(seg.title) + (body ? '\n' + body : '') : body;
    copyNoteTextToClipboard(text, withSeparator ? 'Sección con separador copiada' : 'Contenido de la sección copiado');
}

function openNote(note) {
    currentNote = note;
    noteDirty = false;
    noteCursor = null;
    notesUi.listView.style.display = 'none';
    notesUi.editorView.style.display = 'flex';
    notesUi.backBtn.style.display = 'inline-block';
    notesUi.title.textContent = '📒 Nota';
    notesPanel.classList.add('note-open');
    notesUi.titleInput.value = note.title || '';
    notesUi.folderInput.value = note.folder || '';
    notesUi.status.textContent = '';
    noteSegments = parseNoteSegments(note.body || '');
    // Notas viejas con texto antes del primer separador (o sin ninguno): se les agrega uno al inicio (el texto no cambia)
    if (noteSegments[0].text.trim()) {
        noteSegments.unshift({ type: 'text', text: '' }, { type: 'separator', title: '' });
        markNoteDirty();
    }
    noteSections.reset();
    // Sin texto (p. ej. recién creada, solo con su separador inicial): directo a editar
    setNoteMode(noteHasText(noteSegments) ? 'view' : 'edit');
    renderNotesList();
}

function setNoteMode(mode) {
    if (!currentNote) return;
    noteEditMode = mode === 'edit';
    notesUi.modeBtn.textContent = noteEditMode ? '👁️ Ver' : '✏️ Editar';
    renderNoteBody();
}

function autosizeNoteTextareas() {
    notesUi.view.querySelectorAll('textarea').forEach(ta => {
        if (!ta.offsetParent) return; // oculto (sección contraída): sin medida válida
        ta.style.height = 'auto';
        ta.style.height = ta.scrollHeight + 'px';
    });
}

function buildNoteSegmentEditor(seg, i) {
    const wrap = makeNotesEl('div', 'note-seg');
    const ta = makeNotesEl('textarea', 'note-textarea');
    ta.value = seg.text;
    ta.rows = 2;
    ta.dataset.segIdx = String(i);
    ta.placeholder = 'Escribe aquí… (puedes pegar o arrastrar imágenes y videos)';
    const preview = makeNotesEl('div', 'note-seg-media');
    const remember = () => { noteCursor = { idx: i, pos: ta.selectionStart }; };
    ['focus', 'blur', 'keyup', 'click', 'select'].forEach(ev => ta.addEventListener(ev, remember));
    ta.addEventListener('input', () => {
        seg.text = ta.value;
        remember();
        tagNoteItem(wrap, seg.text);
        renderNoteSegPreview(preview, seg.text);
        ta.style.height = 'auto';
        ta.style.height = ta.scrollHeight + 'px';
        markNoteDirty();
        noteSections.scheduleApply();
    });
    // Pegar un enlace directo a una imagen/video lo inserta como medio de la nota.
    // Los archivos pegados los maneja el pegado global (chat.js → attachFilesToNote).
    ta.addEventListener('paste', (e) => {
        const cd = e.clipboardData;
        if (!cd || Array.from(cd.items || []).some(it => it.kind === 'file')) return;
        const pasted = (cd.getData('text/plain') || '').trim();
        if (!pasted || /\s/.test(pasted)) return;
        const urls = extractMessageUrls(pasted);
        if (urls.length !== 1 || urls[0] !== pasted) return;
        const kind = directMediaKind(pasted);
        if (!kind) return;
        e.preventDefault();
        noteCursor = { idx: i, pos: ta.selectionStart };
        insertMediaTokensInNote([`[[${kind === 'video' ? 'video' : 'imagen'}:${normalizeUrl(pasted)}]]`]);
    });
    tagNoteItem(wrap, seg.text);
    renderNoteSegPreview(preview, seg.text);
    wrap.append(ta, preview);
    return wrap;
}

// Vista previa (imágenes y reproductor de video) bajo cada bloque en modo edición
function renderNoteSegPreview(preview, text) {
    const media = noteMediaInText(text);
    const sig = media.map(m => m.kind + m.url).join('|');
    if (preview.dataset.sig === sig) return;
    preview.dataset.sig = sig;
    preview.replaceChildren();
    media.forEach(m => appendNoteMedia(preview, m.kind, m.url));
    preview.style.display = media.length ? '' : 'none';
}

function appendNoteMedia(container, kind, url) {
    if (kind === 'video') {
        const v = document.createElement('video');
        v.src = url; v.controls = true; v.preload = 'metadata';
        // Formatos que el navegador no reproduce (p. ej. .mkv/.avi): enlace para descargar
        v.addEventListener('error', () => {
            const a = document.createElement('a');
            a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.className = 'note-video-fallback';
            a.textContent = '🎬 Este navegador no reproduce este video: abrir o descargar';
            v.replaceWith(a);
        }, { once: true });
        container.appendChild(v);
    } else {
        const img = document.createElement('img');
        img.src = url;
        img.onclick = () => openLightbox(url);
        container.appendChild(img);
    }
}

// Un tramo de texto → uno o más bloques de lectura (un bloque por párrafo)
function buildNoteViewBlocks(text) {
    const blocks = [];
    (text || '').split(/\n\s*\n/).forEach(par => {
        const media = noteMediaInText(par);
        const clean = stripNoteMediaTokens(par).replace(/^\n+|\s+$/g, '');
        if (!clean.trim() && media.length === 0) return;

        const div = makeNotesEl('div', 'note-block');
        if (clean.trim()) appendMessageText(div, clean, false);
        media.forEach(m => appendNoteMedia(div, m.kind, m.url));
        tagNoteItem(div, par);
        blocks.push(div);
    });
    return blocks;
}

function renderNoteBody() {
    const view = notesUi.view;
    view.replaceChildren();
    noteSegments.forEach((seg, i) => {
        if (seg.type === 'separator') {
            const el = buildSeparatorElement({
                id: `n${i}`,
                title: seg.title,
                onModerate: noteEditMode ? () => removeNoteSeparator(i) : null,
                moderateTitle: 'Quitar separador (el texto se conserva)'
            });
            const copySec = makeNotesEl('button', 'sep-mod sep-copy', '📋');
            copySec.type = 'button';
            copySec.title = 'Copiar solo el contenido de esta sección';
            copySec.addEventListener('click', () => copyNoteSection(i, false));
            const copyWithSep = makeNotesEl('button', 'sep-mod sep-copy', '📋+');
            copyWithSep.type = 'button';
            copyWithSep.title = 'Copiar la sección con su separador';
            copyWithSep.addEventListener('click', () => copyNoteSection(i, true));
            el.insertBefore(copySec, el.querySelector('.sep-mod'));
            el.insertBefore(copyWithSep, el.querySelector('.sep-mod'));
            if (noteEditMode) {
                const ren = makeNotesEl('button', 'sep-mod sep-rename', '✏️');
                ren.type = 'button';
                ren.title = 'Cambiar el título del separador';
                ren.addEventListener('click', () => renameNoteSeparator(i));
                el.insertBefore(ren, el.querySelector('.sep-mod'));
            }
            view.appendChild(el);
        } else if (noteEditMode) {
            // Bloque vacío antes del primer separador (nota nueva): no se muestra
            if (i === 0 && !seg.text && noteSegments.length > 1) return;
            view.appendChild(buildNoteSegmentEditor(seg, i));
        } else {
            buildNoteViewBlocks(seg.text).forEach(b => view.appendChild(b));
        }
    });
    if (!view.querySelector('[data-sec-kind]')) {
        view.appendChild(makeNotesEl('div', 'notes-empty', 'Nota vacía. Pulsa ✏️ Editar para escribir.'));
    }
    noteSections.apply();
    autosizeNoteTextareas();
}

function removeNoteSeparator(i) {
    const prev = noteSegments[i - 1], next = noteSegments[i + 1];
    if (!prev || !next) return;
    prev.text = prev.text + (prev.text && next.text ? '\n' : '') + next.text;
    noteSegments.splice(i, 2);
    noteCursor = null;
    renderNoteBody();
    markNoteDirty();
}

function renameNoteSeparator(i) {
    const seg = noteSegments[i];
    const title = prompt('Título de la sección (vacío = sin título):', seg.title || '');
    if (title === null) return;
    seg.title = title.trim().slice(0, 60);
    renderNoteBody();
    markNoteDirty();
}

// Dónde insertar: el cursor del último cuadro de texto usado; si no hay, al final de la nota.
function getNoteInsertTarget() {
    if (noteEditMode && noteCursor && noteSegments[noteCursor.idx] && noteSegments[noteCursor.idx].type === 'text') {
        return { idx: noteCursor.idx, pos: Math.min(noteCursor.pos, noteSegments[noteCursor.idx].text.length) };
    }
    const idx = noteSegments.length - 1; // el último siempre es de texto
    return { idx, pos: noteSegments[idx].text.length };
}

function focusNoteSegment(idx, pos) {
    if (!noteEditMode) return;
    const ta = notesUi.view.querySelector(`textarea[data-seg-idx="${idx}"]`);
    if (ta) { ta.focus(); ta.setSelectionRange(pos, pos); noteCursor = { idx, pos }; }
}

// Agrega un separador con un bloque NUEVO y vacío justo debajo de la sección
// activa (o al final de la nota). El texto existente no se divide ni se mueve.
function insertSeparatorInNote(title) {
    if (!currentNote) return;
    const { idx } = getNoteInsertTarget();
    noteSegments.splice(idx + 1, 0,
        { type: 'separator', title: (title || '').trim() },
        { type: 'text', text: '' });
    noteCursor = { idx: idx + 2, pos: 0 };
    if (noteEditMode) renderNoteBody();
    else setNoteMode('edit');
    focusNoteSegment(idx + 2, 0);
    markNoteDirty();
}

function insertMediaTokensInNote(tokens) {
    if (!tokens.length) return;
    const { idx, pos } = getNoteInsertTarget();
    const seg = noteSegments[idx];
    const before = seg.text.slice(0, pos);
    const after = seg.text.slice(pos);
    const inserted = (before && !before.endsWith('\n') ? '\n' : '') + tokens.join('\n') + '\n';
    seg.text = before + inserted + after;
    renderNoteBody();
    focusNoteSegment(idx, before.length + inserted.length);
    markNoteDirty();
}

// Sube imágenes/videos a R2 (mismo Worker que el chat) y los deja dentro de la nota.
function isNotesEditorOpen() {
    return isNotesPanelOpen() && !!currentNote;
}

// Las subidas van en fila: varias pegadas seguidas no se pisan el progreso ni el orden
let noteUploadQueue = Promise.resolve();
let noteUploadsPending = 0;
function attachFilesToNote(files) {
    if (!currentNote || !files || files.length === 0) return;
    const note = currentNote;
    const list = Array.from(files);
    noteUploadsPending++;
    notesPanel.classList.add('notes-uploading');
    noteUploadQueue = noteUploadQueue
        .then(() => uploadFilesIntoNote(note, list))
        .catch(err => console.error(err))
        .finally(() => {
            if (--noteUploadsPending === 0) notesPanel.classList.remove('notes-uploading');
        });
    return noteUploadQueue;
}

async function uploadFilesIntoNote(note, files) {
    const tokens = [];
    const failed = [];
    for (let i = 0; i < files.length; i++) {
        const file = asMediaFile(files[i]);
        if (!file) { failed.push(`"${files[i].name}": no es imagen ni video`); continue; }
        const label = `Subiendo ${file.name} (${i + 1}/${files.length})`;
        notesUi.status.textContent = `${label}…`;
        try {
            // Videos: por fragmentos de 1 MB con reintentos (ver uploadMediaFile en media-api.js)
            const uploaded = await uploadMediaFile('chat', file, p => {
                notesUi.status.textContent = `${label}… ${Math.round(p * 100)}%`;
            });
            tokens.push(`[[${file.type.startsWith('video/') ? 'video' : 'imagen'}:${uploaded.url}]]`);
        } catch (err) {
            console.error(err);
            failed.push(`"${file.name}": ${err && err.message ? err.message : err}`);
        }
    }
    notesUi.status.textContent = '';
    if (tokens.length) {
        if (currentNote === note) {
            insertMediaTokensInNote(tokens);
        } else {
            // Se cambió de nota durante la subida: va al final de la nota original
            // Se lee el cuerpo guardado para no pisar cambios hechos mientras tanto
            const { data } = await supabaseClient.from('notes').select('body').eq('id', note.id).single();
            const base = data && typeof data.body === 'string' ? data.body : (note.body || '');
            note.body = (base ? base.replace(/\n*$/, '\n') : '') + tokens.join('\n') + '\n';
            const { error } = await supabaseClient.from('notes')
                .update({ body: note.body, updated_at: new Date().toISOString() }).eq('id', note.id);
            if (error) failed.push('No se pudo guardar en la nota original: ' + error.message);
            else noteToast(`Medios agregados a "${noteDisplayTitle(note)}"`, 'ok');
        }
    }
    if (failed.length) alert('No se pudieron subir:\n' + failed.join('\n'));
}

// Avisa antes de cerrar la pestaña con subidas a medias
window.addEventListener('beforeunload', (e) => {
    if (noteUploadsPending > 0) { e.preventDefault(); e.returnValue = ''; }
});

function markNoteDirty() {
    noteDirty = true;
    notesUi.status.textContent = '…';
    clearTimeout(noteAutosaveTimer);
    noteAutosaveTimer = setTimeout(() => saveCurrentNote(false), NOTE_AUTOSAVE_MS);
}

async function saveCurrentNote(showFeedback) {
    clearTimeout(noteAutosaveTimer);
    if (!currentNote || noteSaving) return;
    noteSaving = true;
    const note = currentNote;
    const payload = {
        title: notesUi.titleInput.value.trim(),
        folder: notesUi.folderInput.value.trim() || null,
        body: serializeNoteSegments(noteSegments),
        updated_at: new Date().toISOString()
    };
    try {
        const { error } = await supabaseClient.from('notes').update(payload).eq('id', note.id);
        if (error) throw error;
        Object.assign(note, payload);
        noteDirty = false;
        renderNotesList();
        notesUi.status.textContent = 'Guardado ✓';
        if (showFeedback) noteToast('Nota guardada', 'ok');
    } catch (err) {
        console.error('Error al guardar la nota:', err);
        notesUi.status.textContent = '⚠️ Sin guardar';
        alert('No se pudo guardar la nota: ' + (err.message || err));
    } finally {
        noteSaving = false;
    }
}

// Guarda lo pendiente si la pestaña pasa a segundo plano
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && noteDirty) saveCurrentNote(false);
});

// Esc sale del modo enfoque (si no hay un visor de imagen abierto encima)
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !notesPanel || !notesPanel.classList.contains('notes-focus')) return;
    if (lightboxModal && lightboxModal.style.display === 'flex') return;
    setNotesFocus(false);
});
