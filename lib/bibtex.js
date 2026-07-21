// Import / export BibTeX (compatible Zotero, Better BibTeX).
import { parseAuthors, authorsToString } from './authors.js';

const TYPE_TO_BIBTEX = {
  article: 'article',
  ouvrage: 'book',
  chapitre: 'incollection',
  these: 'phdthesis',
  rapport: 'techreport',
  web: 'online',
  corpus: 'misc',
  entretien: 'misc',
  archive: 'misc',
};

const BIBTEX_TO_TYPE = {
  article: 'article',
  book: 'ouvrage',
  booklet: 'ouvrage',
  incollection: 'chapitre',
  inbook: 'chapitre',
  inproceedings: 'chapitre',
  conference: 'chapitre',
  phdthesis: 'these',
  mastersthesis: 'these',
  techreport: 'rapport',
  online: 'web',
  misc: 'web',
};

function esc(v) {
  return String(v || '').replace(/[{}]/g, '');
}

export function toBibtex(sources) {
  return sources.map(sourceToEntry).join('\n\n') + '\n';
}

function sourceToEntry(s) {
  const type = TYPE_TO_BIBTEX[s.type] || 'misc';
  const key = s.cite_key || makeKey(s);
  const authorsBib = parseAuthors(s.authors)
    .map((a) => (a.first ? `${a.last}, ${a.first}` : a.last))
    .join(' and ');

  const fields = [];
  const add = (k, v) => { if (v) fields.push(`  ${k} = {${esc(v)}}`); };

  add('author', authorsBib);
  add('title', s.title);
  add('year', s.year);
  if (type === 'article') {
    add('journal', s.container_title);
  } else if (type === 'incollection') {
    add('booktitle', s.container_title);
    add('editor', s.editor);
  }
  add('publisher', s.publisher);
  add('address', s.place);
  add('volume', s.volume);
  add('number', s.issue);
  add('pages', s.pages);
  add('doi', s.doi);
  add('url', s.url);
  add('keywords', s.keywords);
  add('note', s.notes);

  return `@${type}{${key},\n${fields.join(',\n')}\n}`;
}

function makeKey(s) {
  const first = parseAuthors(s.authors)[0];
  const last = (first?.last || 'anon').toLowerCase().replace(/[^a-z]/g, '');
  return `${last}${s.year || ''}`;
}

// --- Parsing -----------------------------------------------------------------
export function parseBibtex(text) {
  const entries = [];
  // Fin d'entrée = un « } » suivi (après espaces éventuels) d'un nouveau « @ »
  // ou de la fin du texte. Fonctionne pour les exports mono- et multi-lignes.
  const re = /@(\w+)\s*\{\s*([^,]+),([\s\S]*?)\}\s*(?=@|$)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const [, rawType, key, body] = m;
    const fields = parseFields(body);
    const type = BIBTEX_TO_TYPE[rawType.toLowerCase()] || 'web';
    const authors = fields.author
      ? authorsToString(parseAuthors(fields.author.replace(/\s+and\s+/gi, '; ')))
      : '';
    entries.push({
      cite_key: key.trim(),
      type,
      title: fields.title || '(sans titre)',
      authors,
      year: fields.year || '',
      container_title: fields.journal || fields.booktitle || '',
      publisher: fields.publisher || '',
      place: fields.address || '',
      editor: fields.editor || '',
      volume: fields.volume || '',
      issue: fields.number || '',
      pages: fields.pages || '',
      doi: fields.doi || '',
      url: fields.url || '',
      keywords: fields.keywords || '',
      notes: fields.note || '',
    });
  }
  return entries;
}

function parseFields(body) {
  const fields = {};
  const re = /(\w+)\s*=\s*(\{|")/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const name = m[1].toLowerCase();
    const open = m[2];
    const close = open === '{' ? '}' : '"';
    let depth = 1;
    let i = m.index + m[0].length;
    let val = '';
    while (i < body.length && depth > 0) {
      const ch = body[i];
      if (open === '{' && ch === '{') depth++;
      else if (open === '{' && ch === '}') { depth--; if (depth === 0) break; }
      else if (open === '"' && ch === '"') { depth--; if (depth === 0) break; }
      val += ch;
      i++;
    }
    fields[name] = val.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    re.lastIndex = i;
  }
  return fields;
}
