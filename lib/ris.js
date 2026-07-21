// Import / export RIS (compatible Zotero, EndNote, Mendeley).
import { parseAuthors, authorsToString } from './authors.js';

const TYPE_TO_RIS = {
  article: 'JOUR',
  ouvrage: 'BOOK',
  chapitre: 'CHAP',
  these: 'THES',
  rapport: 'RPRT',
  web: 'ELEC',
  corpus: 'DATA',
  entretien: 'GEN',
  archive: 'GEN',
};

const RIS_TO_TYPE = {
  JOUR: 'article',
  BOOK: 'ouvrage',
  CHAP: 'chapitre',
  THES: 'these',
  RPRT: 'rapport',
  ELEC: 'web',
  DATA: 'corpus',
  GEN: 'web',
};

export function toRis(sources) {
  return sources.map(sourceToEntry).join('\n') + '\n';
}

function sourceToEntry(s) {
  const lines = [];
  lines.push(`TY  - ${TYPE_TO_RIS[s.type] || 'GEN'}`);
  for (const a of parseAuthors(s.authors)) {
    lines.push(`AU  - ${a.first ? `${a.last}, ${a.first}` : a.last}`);
  }
  const add = (tag, v) => { if (v) lines.push(`${tag}  - ${v}`); };
  add('TI', s.title);
  add('PY', s.year);
  if (s.type === 'article') add('JO', s.container_title);
  else add('T2', s.container_title);
  add('PB', s.publisher);
  add('CY', s.place);
  add('VL', s.volume);
  add('IS', s.issue);
  if (s.pages) {
    const [sp, ep] = String(s.pages).split(/[-–]/);
    add('SP', sp?.trim());
    add('EP', ep?.trim());
  }
  add('DO', s.doi);
  add('UR', s.url);
  add('KW', s.keywords);
  add('N1', s.notes);
  lines.push('ER  - ');
  return lines.join('\n');
}

export function parseRis(text) {
  const entries = [];
  let cur = null;
  const authors = [];
  const flush = () => {
    if (cur) {
      cur.authors = authorsToString(authors.flatMap((a) => parseAuthors(a)));
      entries.push(cur);
    }
    authors.length = 0;
  };
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9]{2})\s{2}-\s?(.*)$/);
    if (!m) continue;
    const [, tag, val] = m;
    switch (tag) {
      case 'TY':
        flush();
        cur = { type: RIS_TO_TYPE[val.trim()] || 'web', title: '', year: '', pages: '' };
        break;
      case 'AU': case 'A1': case 'A2': authors.push(val); break;
      case 'TI': case 'T1': cur && (cur.title = val); break;
      case 'PY': case 'Y1': cur && (cur.year = (val.match(/\d{4}/) || [''])[0]); break;
      case 'JO': case 'JF': case 'T2': cur && (cur.container_title = val); break;
      case 'PB': cur && (cur.publisher = val); break;
      case 'CY': cur && (cur.place = val); break;
      case 'VL': cur && (cur.volume = val); break;
      case 'IS': cur && (cur.issue = val); break;
      case 'SP': cur && (cur.pages = val + (cur.pages ? '' : '')); break;
      case 'EP': cur && (cur.pages = (cur.pages ? cur.pages + '-' : '') + val); break;
      case 'DO': cur && (cur.doi = val); break;
      case 'UR': cur && (cur.url = val); break;
      case 'KW': cur && (cur.keywords = (cur.keywords ? cur.keywords + ', ' : '') + val); break;
      case 'N1': case 'AB': cur && (cur.notes = val); break;
      case 'ER': flush(); cur = null; break;
    }
  }
  flush();
  return entries.filter((e) => e.title);
}
