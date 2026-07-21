// Génération de références bibliographiques formatées.
// Styles pris en charge : APA (7e) et ISO 690 (usage courant en SHS françaises).

import { parseAuthors, initials } from './authors.js';

// Ajoute un point final sauf si la chaîne se termine déjà par . ! ?
function dot(s) {
  return /[.!?]$/.test(s.trim()) ? s.trim() : s.trim() + '.';
}
// Nettoie ponctuation surnuméraire en fin de référence
function tidy(s) {
  return s.replace(/\s+/g, ' ').replace(/,\s*\./g, '.').replace(/[,\s]+$/, '').trim() + (/[.!?]$/.test(s.trim()) ? '' : '.');
}

function formatAuthorsAPA(authorsStr) {
  const authors = parseAuthors(authorsStr);
  if (authors.length === 0) return '';
  const formatted = authors.map((a) => `${a.last}, ${initials(a.first)}`.trim());
  if (formatted.length === 1) return formatted[0];
  if (formatted.length <= 20) {
    return formatted.slice(0, -1).join(', ') + ', & ' + formatted[formatted.length - 1];
  }
  return formatted.slice(0, 19).join(', ') + ', … ' + formatted[formatted.length - 1];
}

function formatAuthorsISO(authorsStr) {
  const authors = parseAuthors(authorsStr);
  if (authors.length === 0) return '';
  const formatted = authors.map((a) => {
    const last = a.last.toUpperCase();
    return a.first ? `${last} ${a.first}` : last;
  });
  if (formatted.length <= 3) return formatted.join(', ');
  return formatted[0] + ' et al.';
}

// ------------------------------------------------------------------ APA -----
function apa(s) {
  const parts = [];
  const authors = formatAuthorsAPA(s.authors);
  if (authors) parts.push(dot(authors));
  parts.push(`(${s.year || 's. d.'}).`);

  if (s.type === 'ouvrage' || s.type === 'these' || s.type === 'rapport') {
    parts.push(`*${s.title}*.`);
    if (s.publisher) parts.push(`${s.publisher}.`);
  } else if (s.type === 'chapitre') {
    parts.push(`${s.title}.`);
    let host = 'Dans ';
    if (s.editor) host += `${s.editor} (dir.), `;
    host += `*${s.container_title}*`;
    if (s.pages) host += ` (p. ${s.pages})`;
    host += '.';
    parts.push(host);
    if (s.publisher) parts.push(`${s.publisher}.`);
  } else {
    // article et par défaut
    parts.push(`${s.title}.`);
    let src = '';
    if (s.container_title) src += `*${s.container_title}*`;
    if (s.volume) src += `, *${s.volume}*`;
    if (s.issue) src += `(${s.issue})`;
    if (s.pages) src += `, ${s.pages}`;
    if (src) parts.push(src.replace(/^, /, '') + '.');
  }
  if (s.doi) parts.push(`https://doi.org/${s.doi.replace(/^https?:\/\/doi\.org\//, '')}`);
  else if (s.url) parts.push(s.url);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

// -------------------------------------------------------------- ISO 690 -----
function iso690(s) {
  const parts = [];
  const authors = formatAuthorsISO(s.authors);
  if (authors) parts.push(dot(authors));

  if (s.type === 'ouvrage' || s.type === 'these' || s.type === 'rapport') {
    parts.push(`*${s.title}*.`);
    if (s.place || s.publisher) {
      parts.push([s.place, s.publisher].filter(Boolean).join(' : ') + ',');
    }
    if (s.year) parts.push(`${s.year}.`);
  } else if (s.type === 'chapitre') {
    parts.push(`${s.title}.`);
    let host = 'In : ';
    if (s.editor) host += `${s.editor} (dir.). `;
    host += `*${s.container_title}*.`;
    parts.push(host);
    if (s.place || s.publisher) {
      parts.push([s.place, s.publisher].filter(Boolean).join(' : ') + ',');
    }
    if (s.year) parts.push(`${s.year}.`);
    if (s.pages) parts.push(`p. ${s.pages}.`);
  } else {
    parts.push(`${s.title}.`);
    if (s.container_title) parts.push(`*${s.container_title}*.`);
    if (s.year) parts.push(`${s.year},`);
    if (s.volume) parts.push(`vol. ${s.volume},`);
    if (s.issue) parts.push(`n° ${s.issue},`);
    if (s.pages) parts.push(`p. ${s.pages}.`);
  }
  if (s.doi) parts.push(`DOI : ${s.doi.replace(/^https?:\/\/doi\.org\//, '')}.`);
  return tidy(parts.join(' '));
}

const FORMATTERS = { apa, iso690 };

export function formatCitation(source, style = 'apa') {
  const fn = FORMATTERS[style] || apa;
  return fn(source);
}

// Tri par premier auteur puis année, comme dans une bibliographie
export function formatBibliography(sources, style = 'apa') {
  const sorted = [...sources].sort((a, b) => {
    const la = parseAuthors(a.authors)[0]?.last || a.title;
    const lb = parseAuthors(b.authors)[0]?.last || b.title;
    return la.localeCompare(lb, 'fr') || String(a.year).localeCompare(String(b.year));
  });
  return sorted.map((s) => formatCitation(s, style));
}
