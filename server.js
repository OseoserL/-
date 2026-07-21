import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';
import { formatCitation, formatBibliography } from './lib/citation.js';
import { toBibtex, parseBibtex } from './lib/bibtex.js';
import { toRis, parseRis } from './lib/ris.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '5mb' }));
app.use(express.text({ type: ['text/plain', 'application/x-bibtex', 'application/x-research-info-systems'], limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ------------------------------------------------------------- Chapitres ----
const CHAPTER_FIELDS = ['title', 'description', 'word_goal', 'word_count', 'status', 'deadline', 'position'];

app.get('/api/chapters', (req, res) => {
  const rows = db.prepare('SELECT * FROM chapters ORDER BY position, id').all();
  res.json(rows);
});

app.post('/api/chapters', (req, res) => {
  const maxPos = db.prepare('SELECT COALESCE(MAX(position), 0) AS m FROM chapters').get().m;
  const data = pick(req.body, CHAPTER_FIELDS);
  data.position = data.position ?? maxPos + 1;
  const info = db.prepare(`
    INSERT INTO chapters (title, description, word_goal, word_count, status, deadline, position)
    VALUES (@title, @description, @word_goal, @word_count, @status, @deadline, @position)
  `).run(withDefaults(data, { title: 'Nouveau chapitre', description: '', word_goal: 0, word_count: 0, status: 'plan', deadline: null }));
  res.status(201).json(db.prepare('SELECT * FROM chapters WHERE id = ?').get(info.lastInsertRowid));
});

app.put('/api/chapters/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM chapters WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Chapitre introuvable' });
  const data = { ...existing, ...pick(req.body, CHAPTER_FIELDS), updated_at: new Date().toISOString() };
  db.prepare(`
    UPDATE chapters SET title=@title, description=@description, word_goal=@word_goal,
      word_count=@word_count, status=@status, deadline=@deadline, position=@position,
      updated_at=@updated_at WHERE id=@id
  `).run({ ...data, id: existing.id });
  res.json(db.prepare('SELECT * FROM chapters WHERE id = ?').get(existing.id));
});

app.delete('/api/chapters/:id', (req, res) => {
  db.prepare('DELETE FROM chapters WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// --------------------------------------------------------------- Sources ----
const SOURCE_FIELDS = ['cite_key', 'type', 'title', 'authors', 'year', 'container_title',
  'publisher', 'place', 'editor', 'volume', 'issue', 'pages', 'doi', 'url',
  'theme', 'keywords', 'reading_status', 'citation_status', 'notes'];

app.get('/api/sources', (req, res) => {
  const { q, theme, reading_status, type } = req.query;
  let sql = 'SELECT * FROM sources WHERE 1=1';
  const params = {};
  if (q) { sql += ' AND (title LIKE @q OR authors LIKE @q OR keywords LIKE @q)'; params.q = `%${q}%`; }
  if (theme) { sql += ' AND theme = @theme'; params.theme = theme; }
  if (reading_status) { sql += ' AND reading_status = @rs'; params.rs = reading_status; }
  if (type) { sql += ' AND type = @type'; params.type = type; }
  sql += ' ORDER BY authors, year';
  res.json(db.prepare(sql).all(params));
});

app.post('/api/sources', (req, res) => {
  const data = withDefaults(pick(req.body, SOURCE_FIELDS), sourceDefaults());
  const info = insertSource(data);
  res.status(201).json(db.prepare('SELECT * FROM sources WHERE id = ?').get(info.lastInsertRowid));
});

app.put('/api/sources/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM sources WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Source introuvable' });
  const data = { ...existing, ...pick(req.body, SOURCE_FIELDS), id: existing.id, updated_at: new Date().toISOString() };
  db.prepare(`
    UPDATE sources SET cite_key=@cite_key, type=@type, title=@title, authors=@authors, year=@year,
      container_title=@container_title, publisher=@publisher, place=@place, editor=@editor,
      volume=@volume, issue=@issue, pages=@pages, doi=@doi, url=@url, theme=@theme,
      keywords=@keywords, reading_status=@reading_status, citation_status=@citation_status,
      notes=@notes, updated_at=@updated_at WHERE id=@id
  `).run(data);
  res.json(db.prepare('SELECT * FROM sources WHERE id = ?').get(existing.id));
});

app.delete('/api/sources/:id', (req, res) => {
  db.prepare('DELETE FROM sources WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ------------------------------------------- Rattachement source ↔ chapitre --
app.get('/api/chapters/:id/sources', (req, res) => {
  const rows = db.prepare(`
    SELECT s.* FROM sources s
    JOIN chapter_sources cs ON cs.source_id = s.id
    WHERE cs.chapter_id = ? ORDER BY s.authors, s.year
  `).all(req.params.id);
  res.json(rows);
});

app.post('/api/chapters/:cid/sources/:sid', (req, res) => {
  db.prepare('INSERT OR IGNORE INTO chapter_sources (chapter_id, source_id) VALUES (?, ?)')
    .run(req.params.cid, req.params.sid);
  res.status(204).end();
});

app.delete('/api/chapters/:cid/sources/:sid', (req, res) => {
  db.prepare('DELETE FROM chapter_sources WHERE chapter_id = ? AND source_id = ?')
    .run(req.params.cid, req.params.sid);
  res.status(204).end();
});

// ---------------------------------------------------------- Bibliographie ----
app.get('/api/bibliography', (req, res) => {
  const style = req.query.style || 'apa';
  const onlyCited = req.query.cited === '1';
  let sql = 'SELECT * FROM sources';
  if (onlyCited) sql += " WHERE citation_status = 'cite'";
  const sources = db.prepare(sql).all();
  res.json({ style, entries: formatBibliography(sources, style) });
});

// --------------------------------------------------------- Import / Export ---
app.get('/api/export/bibtex', (req, res) => {
  const sources = db.prepare('SELECT * FROM sources ORDER BY authors, year').all();
  res.type('application/x-bibtex').send(toBibtex(sources));
});

app.get('/api/export/ris', (req, res) => {
  const sources = db.prepare('SELECT * FROM sources ORDER BY authors, year').all();
  res.type('application/x-research-info-systems').send(toRis(sources));
});

app.post('/api/import/:format', (req, res) => {
  const text = typeof req.body === 'string' ? req.body : req.body.text;
  if (!text) return res.status(400).json({ error: 'Aucun contenu fourni' });
  const parsed = req.params.format === 'ris' ? parseRis(text) : parseBibtex(text);
  let imported = 0;
  const tx = db.transaction((items) => {
    for (const item of items) {
      insertSource(withDefaults(pick(item, SOURCE_FIELDS), sourceDefaults()));
      imported++;
    }
  });
  tx(parsed);
  res.json({ imported, total: parsed.length });
});

// -------------------------------------------------------------- Dashboard ----
app.get('/api/stats', (req, res) => {
  const chapters = db.prepare('SELECT * FROM chapters').all();
  const totalGoal = chapters.reduce((n, c) => n + (c.word_goal || 0), 0);
  const totalCount = chapters.reduce((n, c) => n + (c.word_count || 0), 0);
  const byStatus = countBy(chapters, 'status');
  const sources = db.prepare('SELECT reading_status, citation_status, theme FROM sources').all();
  res.json({
    chapters: {
      total: chapters.length,
      total_word_goal: totalGoal,
      total_word_count: totalCount,
      progress: totalGoal ? Math.round((totalCount / totalGoal) * 100) : 0,
      by_status: byStatus,
    },
    sources: {
      total: sources.length,
      by_reading: countBy(sources, 'reading_status'),
      by_citation: countBy(sources, 'citation_status'),
      by_theme: countBy(sources, 'theme'),
    },
  });
});

// ------------------------------------------------------------------ helpers --
function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj && obj[k] !== undefined) out[k] = obj[k];
  return out;
}
function withDefaults(data, defaults) {
  return { ...defaults, ...data };
}
function sourceDefaults() {
  return {
    cite_key: '', type: 'article', title: '(sans titre)', authors: '', year: '',
    container_title: '', publisher: '', place: '', editor: '', volume: '', issue: '',
    pages: '', doi: '', url: '', theme: 'littérature', keywords: '',
    reading_status: 'a_lire', citation_status: 'non_cite', notes: '',
  };
}
function insertSource(data) {
  return db.prepare(`
    INSERT INTO sources (cite_key, type, title, authors, year, container_title, publisher,
      place, editor, volume, issue, pages, doi, url, theme, keywords, reading_status,
      citation_status, notes)
    VALUES (@cite_key, @type, @title, @authors, @year, @container_title, @publisher,
      @place, @editor, @volume, @issue, @pages, @doi, @url, @theme, @keywords,
      @reading_status, @citation_status, @notes)
  `).run(data);
}
function countBy(rows, key) {
  const out = {};
  for (const r of rows) { const v = r[key] || '—'; out[v] = (out[v] || 0) + 1; }
  return out;
}

app.listen(PORT, () => {
  console.log(`Suivi de thèse — http://localhost:${PORT}`);
});

export default app;
