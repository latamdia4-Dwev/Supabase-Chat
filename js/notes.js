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
let currentNote = null;
let noteEditMode = false;
let noteDirty = false;
let noteSaving = false;
let noteAutosaveTimer = null;
let noteSections = null;
const notesUi = {};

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

// Cuerpo de texto → bloques [{type:'separator',title} | {type:'text',text}].
// Un bloque de texto es un párrafo (se separan por línea en blanco).
function parseNoteBlocks(body) {
    const blocks = [];
    let buffer = [];
    const flush = () => {
        const text = buffer.join('\n').replace(/\s+$/, '');
        if (text.trim()) blocks.push({ type: 'text', text });
        buffer = [];
    };
    (body || '').replace(/\r\n?/g, '\n').split('\n').forEach(line => {
        const sep = parseSeparatorLine(line);
        if (sep) { flush(); blocks.push({ type: 'separator', title: sep.title }); }
        else if (!line.trim()) flush();
        else buffer.push(line);
    });
    flush();
    return blocks;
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

    notesUi.list = makeNotesEl('div', 'notes-list');
    listView.append(toolbar, hiddenRow, notesUi.list);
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
    notesUi.saveBtn = makeNotesEl('button', 'notes-primary-btn', '💾 Guardar');
    notesUi.saveBtn.type = 'button';
    notesUi.status = makeNotesEl('span', 'notes-status', '');
    actionRow.append(notesUi.modeBtn, notesUi.sepBtn, notesUi.saveBtn, notesUi.status);

    notesUi.view = makeNotesEl('div', 'note-view');
    noteSections = createSectionController(notesUi.view);
    noteSections.bar.style.display = 'none';

    notesUi.textarea = makeNotesEl('textarea', 'note-textarea');
    notesUi.textarea.placeholder = 'Escribe tu nota aquí…';
    notesUi.textarea.style.display = 'none';

    editorView.append(notesUi.titleInput, metaRow, actionRow, noteSections.bar, notesUi.view, notesUi.textarea);
    notesUi.editorView = editorView;

    notesPanel.append(header, listView, editorView);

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
    notesUi.modeBtn.addEventListener('click', () => setNoteMode(noteEditMode ? 'view' : 'edit'));
    notesUi.sepBtn.addEventListener('click', () => {
        openSeparatorPrompt(notesUi.sepBtn, insertSeparatorInNote);
    });
    notesUi.saveBtn.addEventListener('click', () => saveCurrentNote(true));
    [notesUi.titleInput, notesUi.folderInput, notesUi.textarea].forEach(el =>
        el.addEventListener('input', markNoteDirty));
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

function showNotesList() {
    notesUi.listView.style.display = 'flex';
    notesUi.editorView.style.display = 'none';
    notesUi.backBtn.style.display = 'none';
    notesUi.title.textContent = '📒 Notas';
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
        if (!currentNote) renderNotesList();
    } catch (err) {
        console.error('Error al cargar notas:', err);
        notesUi.list.replaceChildren(makeNotesEl('div', 'notes-empty',
            'No se pudieron cargar las notas (¿ejecutaste sql/notes_and_sections.sql?).'));
    }
}

async function createNote() {
    if (!currentUserId) return;
    try {
        const { data, error } = await supabaseClient
            .from('notes').insert([{ user_id: currentUserId }]).select().single();
        if (error) throw error;
        notesCache.unshift(data);
        openNote(data);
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
    const visible = notesCache.filter(n => {
        if (n.is_hidden && !notesShowHidden) return false;
        if (!term) return true;
        return `${n.title} ${n.folder || ''} ${n.body}`.toLowerCase().includes(term);
    });

    notesUi.list.replaceChildren();
    if (visible.length === 0) {
        const hiddenCount = notesCache.filter(n => n.is_hidden).length;
        notesUi.list.appendChild(makeNotesEl('div', 'notes-empty',
            notesCache.length === 0
                ? 'Aún no tienes notas. Crea la primera con ➕ Nueva nota.'
                : hiddenCount && !notesShowHidden
                    ? 'No hay notas visibles (tienes notas ocultas: activa "Mostrar notas ocultas").'
                    : 'Sin resultados.'));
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

    // Sugerencias de carpetas para el editor
    notesUi.folderList.replaceChildren();
    const folders = new Set(notesCache.map(n => (n.folder || '').trim()).filter(Boolean));
    folders.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f;
        notesUi.folderList.appendChild(opt);
    });
}

function buildNoteCard(note) {
    const card = makeNotesEl('div', 'note-card' + (note.is_hidden ? ' note-card-hidden' : ''));
    const main = makeNotesEl('div', 'note-card-main');
    main.appendChild(makeNotesEl('div', 'note-card-title', (note.is_hidden ? '🙈 ' : '') + noteDisplayTitle(note)));
    const snippet = (note.body || '').split('\n').filter(l => l.trim() && !parseSeparatorLine(l)).join(' ').slice(0, 90);
    if (snippet) main.appendChild(makeNotesEl('div', 'note-card-snippet', snippet));
    main.appendChild(makeNotesEl('div', 'note-card-date', formatNoteDate(note.updated_at)));
    main.addEventListener('click', () => openNote(note));

    const hideBtn = makeNotesEl('button', 'note-card-btn', note.is_hidden ? '♻️' : '🙈');
    hideBtn.type = 'button';
    hideBtn.title = note.is_hidden ? 'Restaurar nota' : 'Ocultar nota (no se borra)';
    hideBtn.addEventListener('click', (e) => { e.stopPropagation(); setNoteHidden(note, !note.is_hidden); });

    card.append(main, hideBtn);
    return card;
}

// ── EDITOR ──────────────────────────────────────────────────────────────
function openNote(note) {
    currentNote = note;
    noteDirty = false;
    notesUi.listView.style.display = 'none';
    notesUi.editorView.style.display = 'flex';
    notesUi.backBtn.style.display = 'inline-block';
    notesUi.title.textContent = '📒 Nota';
    notesUi.titleInput.value = note.title || '';
    notesUi.folderInput.value = note.folder || '';
    notesUi.textarea.value = note.body || '';
    notesUi.status.textContent = '';
    noteSections.reset();
    setNoteMode((note.body || '').trim() ? 'view' : 'edit');
}

function setNoteMode(mode) {
    if (!currentNote) return;
    noteEditMode = mode === 'edit';
    if (!noteEditMode) renderNoteView();
    notesUi.textarea.style.display = noteEditMode ? 'block' : 'none';
    notesUi.view.style.display = noteEditMode ? 'none' : 'flex';
    noteSections.bar.style.display = noteEditMode ? 'none' : 'flex';
    notesUi.modeBtn.textContent = noteEditMode ? '👁️ Ver' : '✏️ Editar';
    if (noteEditMode) notesUi.textarea.focus();
}

function renderNoteView() {
    const body = notesUi.textarea.value;
    notesUi.view.replaceChildren();
    const blocks = parseNoteBlocks(body);
    if (blocks.length === 0) {
        notesUi.view.appendChild(makeNotesEl('div', 'notes-empty', 'Nota vacía. Pulsa ✏️ Editar para escribir.'));
        noteSections.apply();
        return;
    }
    blocks.forEach((block, i) => {
        if (block.type === 'separator') {
            notesUi.view.appendChild(buildSeparatorElement({ id: `n${i}`, title: block.title }));
            return;
        }
        const div = makeNotesEl('div', 'note-block');
        appendMessageText(div, block.text, false);
        extractMessageUrls(block.text).forEach(url => {
            const kind = classifyUrl(url);
            if (kind === 'image' || kind === 'video') appendMessageMedia(div, normalizeUrl(url));
        });
        tagSectionItem(div, { text: block.text });
        notesUi.view.appendChild(div);
    });
    noteSections.apply();
}

function insertSeparatorInNote(title) {
    if (!currentNote) return;
    if (!noteEditMode) {
        setNoteMode('edit');
        const end = notesUi.textarea.value.length;
        notesUi.textarea.setSelectionRange(end, end);
    }
    const ta = notesUi.textarea;
    const start = ta.selectionStart ?? ta.value.length;
    const endSel = ta.selectionEnd ?? start;
    const before = ta.value.slice(0, start);
    const after = ta.value.slice(endSel);
    const prefix = before && !before.endsWith('\n') ? '\n' : '';
    const inserted = prefix + buildSeparatorLine(title) + '\n';
    ta.value = before + inserted + after;
    const caret = before.length + inserted.length;
    ta.setSelectionRange(caret, caret);
    ta.focus();
    markNoteDirty();
}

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
        body: notesUi.textarea.value,
        updated_at: new Date().toISOString()
    };
    try {
        const { error } = await supabaseClient.from('notes').update(payload).eq('id', note.id);
        if (error) throw error;
        Object.assign(note, payload);
        noteDirty = false;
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
