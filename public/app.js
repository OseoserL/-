// ---------------------------------------------------------------------------
// Suivi de thèse — application monopage (vanilla JS)
// ---------------------------------------------------------------------------

const api = {
  async get(url) { return (await fetch(url)).json(); },
  async send(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.status === 204 ? null : res.json();
  },
  del(url) { return fetch(url, { method: 'DELETE' }); },
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mdItalic = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');

const LABELS = {
  status: { plan: 'Plan', brouillon: 'Brouillon', revision: 'Révision', final: 'Final' },
  reading: { a_lire: 'À lire', en_cours: 'En cours', lu: 'Lu' },
  citation: { non_cite: 'Non cité', cite: 'Cité' },
  type: { article: 'Article', ouvrage: 'Ouvrage', chapitre: 'Chapitre', corpus: 'Corpus', entretien: 'Entretien', archive: 'Archive', these: 'Thèse', rapport: 'Rapport', web: 'Web' },
  theme: { 'littérature': 'Littérature théorique', terrain: 'Données de terrain', corpus: 'Corpus', 'méthodo': 'Méthodologie' },
};

// ------------------------------------------------------------- Navigation ---
$$('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    $$('.tab').forEach((t) => t.classList.remove('active'));
    $$('.view').forEach((v) => v.classList.remove('active'));
    tab.classList.add('active');
    $('#' + tab.dataset.view).classList.add('active');
    render(tab.dataset.view);
  });
});

function render(view) {
  if (view === 'dashboard') renderDashboard();
  if (view === 'chapters') renderChapters();
  if (view === 'library') renderLibrary();
  if (view === 'bibliography') renderBibliography();
}

// -------------------------------------------------------------- Dashboard ---
async function renderDashboard() {
  const s = await api.get('/api/stats');
  const el = $('#dashboard');
  const barSection = (title, obj, labels) => {
    const total = Object.values(obj).reduce((a, b) => a + b, 0) || 1;
    const rows = Object.entries(obj).map(([k, v]) => `
      <div class="bar-row">
        <span class="name">${esc(labels[k] || k)}</span>
        <span class="track"><span style="width:${(v / total) * 100}%"></span></span>
        <span class="val">${v}</span>
      </div>`).join('') || '<p class="empty">Aucune donnée</p>';
    return `<div class="dash-section"><h3>${title}</h3>${rows}</div>`;
  };

  el.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><div class="num">${s.chapters.progress}%</div><div class="label">Progression rédaction</div></div>
      <div class="stat"><div class="num">${s.chapters.total_word_count.toLocaleString('fr')}</div><div class="label">Mots écrits / ${s.chapters.total_word_goal.toLocaleString('fr')}</div></div>
      <div class="stat"><div class="num">${s.chapters.total}</div><div class="label">Chapitres</div></div>
      <div class="stat"><div class="num">${s.sources.total}</div><div class="label">Sources</div></div>
    </div>
    ${barSection('Chapitres par statut', s.chapters.by_status, LABELS.status)}
    ${barSection('Sources par statut de lecture', s.sources.by_reading, LABELS.reading)}
    ${barSection('Sources par thème', s.sources.by_theme, LABELS.theme)}
  `;
}

// --------------------------------------------------------------- Chapitres ---
async function renderChapters() {
  const chapters = await api.get('/api/chapters');
  const list = $('#chapters-list');
  if (!chapters.length) {
    list.innerHTML = '<p class="empty">Aucun chapitre pour l’instant. Ajoutez votre premier chapitre pour commencer le suivi.</p>';
    return;
  }
  list.innerHTML = chapters.map((c) => {
    const pct = c.word_goal ? Math.min(100, Math.round((c.word_count / c.word_goal) * 100)) : 0;
    const deadline = c.deadline ? new Date(c.deadline).toLocaleDateString('fr') : '—';
    return `
      <div class="chapter-card" data-id="${c.id}">
        <div class="row">
          <div>
            <h3>${esc(c.title)}</h3>
            ${c.description ? `<p class="desc">${esc(c.description)}</p>` : ''}
          </div>
          <span class="badge ${c.status}">${LABELS.status[c.status] || c.status}</span>
        </div>
        <div class="progress"><span style="width:${pct}%"></span></div>
        <div class="meta">
          <span><b>${c.word_count.toLocaleString('fr')}</b> / ${c.word_goal.toLocaleString('fr')} mots (${pct}%)</span>
          <span>Échéance : <b>${deadline}</b></span>
          <span style="margin-left:auto"></span>
          <button class="btn" data-act="edit">Modifier</button>
          <button class="btn danger" data-act="del">Suppr.</button>
        </div>
      </div>`;
  }).join('');

  $$('.chapter-card').forEach((card) => {
    const id = card.dataset.id;
    const c = chapters.find((x) => x.id == id);
    $('[data-act=edit]', card).onclick = () => chapterForm(c);
    $('[data-act=del]', card).onclick = async () => {
      if (confirm(`Supprimer « ${c.title} » ?`)) { await api.del(`/api/chapters/${id}`); renderChapters(); toast('Chapitre supprimé'); }
    };
  });
}

$('#add-chapter').onclick = () => chapterForm();

function chapterForm(c = {}) {
  openModal(c.id ? 'Modifier le chapitre' : 'Nouveau chapitre', `
    <div class="field"><label>Titre</label><input id="f-title" value="${esc(c.title || '')}" /></div>
    <div class="field"><label>Description / objectif</label><textarea id="f-desc">${esc(c.description || '')}</textarea></div>
    <div class="field-grid">
      <div class="field"><label>Objectif de mots</label><input id="f-goal" type="number" value="${c.word_goal || 0}" /></div>
      <div class="field"><label>Mots actuels</label><input id="f-count" type="number" value="${c.word_count || 0}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>Statut</label>${select('f-status', LABELS.status, c.status || 'plan')}</div>
      <div class="field"><label>Échéance</label><input id="f-deadline" type="date" value="${c.deadline || ''}" /></div>
    </div>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Annuler</button>
      <button class="btn primary" id="f-save">Enregistrer</button>
    </div>
  `);
  $('#f-save').onclick = async () => {
    const body = {
      title: $('#f-title').value.trim() || 'Nouveau chapitre',
      description: $('#f-desc').value.trim(),
      word_goal: +$('#f-goal').value || 0,
      word_count: +$('#f-count').value || 0,
      status: $('#f-status').value,
      deadline: $('#f-deadline').value || null,
    };
    if (c.id) await api.send('PUT', `/api/chapters/${c.id}`, body);
    else await api.send('POST', '/api/chapters', body);
    closeModal(); renderChapters(); toast('Chapitre enregistré');
  };
}

// -------------------------------------------------------------- Bibliothèque ---
let libFilters = { q: '', theme: '', reading_status: '' };

async function renderLibrary() {
  const params = new URLSearchParams(Object.entries(libFilters).filter(([, v]) => v));
  const sources = await api.get('/api/sources?' + params);
  const list = $('#sources-list');
  if (!sources.length) {
    list.innerHTML = '<p class="empty">Aucune source. Ajoutez-en une ou importez un fichier BibTeX/RIS depuis Zotero.</p>';
    return;
  }
  list.innerHTML = sources.map((s) => `
    <div class="source-row" data-id="${s.id}">
      <div>
        <div class="title">${esc(s.title)}</div>
        <div class="sub">${esc(s.authors || 'Auteur inconnu')}${s.year ? ' · ' + esc(s.year) : ''}${s.container_title ? ' · ' + esc(s.container_title) : ''}</div>
        <div class="tags">
          <span class="chip">${LABELS.type[s.type] || s.type}</span>
          ${s.theme ? `<span class="chip">${LABELS.theme[s.theme] || s.theme}</span>` : ''}
          <span class="badge ${s.reading_status}">${LABELS.reading[s.reading_status]}</span>
          ${s.citation_status === 'cite' ? '<span class="badge cite">Cité</span>' : ''}
          ${(s.keywords || '').split(',').map((k) => k.trim()).filter(Boolean).map((k) => `<span class="chip">${esc(k)}</span>`).join('')}
        </div>
      </div>
      <div class="actions">
        <button class="btn" data-act="edit">Modifier</button>
        <button class="btn danger" data-act="del">Suppr.</button>
      </div>
    </div>`).join('');

  $$('.source-row').forEach((row) => {
    const s = sources.find((x) => x.id == row.dataset.id);
    $('[data-act=edit]', row).onclick = () => sourceForm(s);
    $('[data-act=del]', row).onclick = async () => {
      if (confirm(`Supprimer « ${s.title} » ?`)) { await api.del(`/api/sources/${s.id}`); renderLibrary(); toast('Source supprimée'); }
    };
  });
}

$('#search').oninput = debounce((e) => { libFilters.q = e.target.value; renderLibrary(); }, 250);
$('#filter-theme').onchange = (e) => { libFilters.theme = e.target.value; renderLibrary(); };
$('#filter-reading').onchange = (e) => { libFilters.reading_status = e.target.value; renderLibrary(); };
$('#add-source').onclick = () => sourceForm();

function sourceForm(s = {}) {
  openModal(s.id ? 'Modifier la source' : 'Nouvelle source', `
    <div class="field-grid">
      <div class="field"><label>Type</label>${select('f-type', LABELS.type, s.type || 'article')}</div>
      <div class="field"><label>Année</label><input id="f-year" value="${esc(s.year || '')}" /></div>
    </div>
    <div class="field"><label>Titre</label><input id="f-title" value="${esc(s.title || '')}" /></div>
    <div class="field"><label>Auteur·e·s <small>(Nom, Prénom ; Nom, Prénom)</small></label><input id="f-authors" value="${esc(s.authors || '')}" /></div>
    <div class="field"><label>Revue / ouvrage hôte</label><input id="f-container" value="${esc(s.container_title || '')}" /></div>
    <div class="field-grid">
      <div class="field"><label>Éditeur / direction</label><input id="f-editor" value="${esc(s.editor || '')}" /></div>
      <div class="field"><label>Maison d’édition</label><input id="f-publisher" value="${esc(s.publisher || '')}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>Lieu</label><input id="f-place" value="${esc(s.place || '')}" /></div>
      <div class="field"><label>Pages</label><input id="f-pages" value="${esc(s.pages || '')}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>Volume</label><input id="f-volume" value="${esc(s.volume || '')}" /></div>
      <div class="field"><label>Numéro</label><input id="f-issue" value="${esc(s.issue || '')}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>DOI</label><input id="f-doi" value="${esc(s.doi || '')}" /></div>
      <div class="field"><label>URL</label><input id="f-url" value="${esc(s.url || '')}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>Thème</label>${select('f-theme', LABELS.theme, s.theme || 'littérature')}</div>
      <div class="field"><label>Clé BibTeX</label><input id="f-key" value="${esc(s.cite_key || '')}" /></div>
    </div>
    <div class="field"><label>Concepts / mots-clés <small>(séparés par des virgules)</small></label><input id="f-keywords" value="${esc(s.keywords || '')}" /></div>
    <div class="field-grid">
      <div class="field"><label>Statut de lecture</label>${select('f-reading', LABELS.reading, s.reading_status || 'a_lire')}</div>
      <div class="field"><label>Citation</label>${select('f-citation', LABELS.citation, s.citation_status || 'non_cite')}</div>
    </div>
    <div class="field"><label>Notes</label><textarea id="f-notes">${esc(s.notes || '')}</textarea></div>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Annuler</button>
      <button class="btn primary" id="f-save">Enregistrer</button>
    </div>
  `);
  $('#f-save').onclick = async () => {
    const body = {
      type: $('#f-type').value, year: $('#f-year').value.trim(),
      title: $('#f-title').value.trim() || '(sans titre)', authors: $('#f-authors').value.trim(),
      container_title: $('#f-container').value.trim(), editor: $('#f-editor').value.trim(),
      publisher: $('#f-publisher').value.trim(), place: $('#f-place').value.trim(),
      pages: $('#f-pages').value.trim(), volume: $('#f-volume').value.trim(), issue: $('#f-issue').value.trim(),
      doi: $('#f-doi').value.trim(), url: $('#f-url').value.trim(), theme: $('#f-theme').value,
      cite_key: $('#f-key').value.trim(), keywords: $('#f-keywords').value.trim(),
      reading_status: $('#f-reading').value, citation_status: $('#f-citation').value,
      notes: $('#f-notes').value.trim(),
    };
    if (s.id) await api.send('PUT', `/api/sources/${s.id}`, body);
    else await api.send('POST', '/api/sources', body);
    closeModal(); renderLibrary(); toast('Source enregistrée');
  };
}

// Import BibTeX / RIS
$('#import-btn').onclick = () => {
  openModal('Importer des références', `
    <p class="desc" style="color:var(--muted);font-size:.88rem">Collez le contenu d’un fichier <b>.bib</b> (BibTeX) ou <b>.ris</b> exporté depuis Zotero, ou choisissez un fichier.</p>
    <div class="field"><input type="file" id="f-file" accept=".bib,.ris,.txt" /></div>
    <div class="field"><label>ou collez ici</label><textarea id="f-text" style="min-height:180px;font-family:monospace;font-size:.82rem"></textarea></div>
    <div class="field"><label>Format</label>${select('f-format', { bibtex: 'BibTeX (.bib)', ris: 'RIS (.ris)' }, 'bibtex')}</div>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Annuler</button>
      <button class="btn primary" id="f-import">Importer</button>
    </div>
  `);
  $('#f-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $('#f-text').value = await file.text();
    if (file.name.endsWith('.ris')) $('#f-format').value = 'ris';
  };
  $('#f-import').onclick = async () => {
    const text = $('#f-text').value.trim();
    if (!text) return toast('Aucun contenu à importer');
    const format = $('#f-format').value;
    const res = await fetch(`/api/import/${format}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text });
    const { imported } = await res.json();
    closeModal(); renderLibrary(); toast(`${imported} référence(s) importée(s)`);
  };
};

// ------------------------------------------------------------ Bibliographie ---
async function renderBibliography() {
  const style = $('#biblio-style').value;
  const cited = $('#biblio-cited').checked ? '1' : '0';
  const data = await api.get(`/api/bibliography?style=${style}&cited=${cited}`);
  const out = $('#biblio-output');
  out.innerHTML = data.entries.length
    ? data.entries.map((e) => `<p>${mdItalic(e)}</p>`).join('')
    : '<p class="empty">Aucune référence à afficher.</p>';
}
$('#biblio-style').onchange = renderBibliography;
$('#biblio-cited').onchange = renderBibliography;
$('#copy-biblio').onclick = () => {
  const text = $$('#biblio-output p').map((p) => p.textContent).join('\n\n');
  navigator.clipboard.writeText(text).then(() => toast('Bibliographie copiée'));
};

// ------------------------------------------------------------------ helpers ---
function select(id, options, current) {
  const opts = Object.entries(options).map(([v, l]) =>
    `<option value="${v}"${v === current ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return `<select id="${id}">${opts}</select>`;
}
function openModal(title, html) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').classList.remove('hidden');
}
function closeModal() { $('#modal').classList.add('hidden'); }
window.closeModal = closeModal;
$('#modal-close').onclick = closeModal;
$('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2400);
}
function debounce(fn, ms) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

// Démarrage
renderDashboard();
