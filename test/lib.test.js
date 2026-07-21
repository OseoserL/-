import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBibtex, toBibtex } from '../lib/bibtex.js';
import { parseRis, toRis } from '../lib/ris.js';
import { formatCitation } from '../lib/citation.js';
import { parseAuthors, authorsToString } from '../lib/authors.js';

test('parseAuthors gère les deux formats', () => {
  assert.deepEqual(parseAuthors('Bourdieu, Pierre'), [{ last: 'Bourdieu', first: 'Pierre' }]);
  assert.deepEqual(parseAuthors('Pierre Bourdieu'), [{ last: 'Bourdieu', first: 'Pierre' }]);
  assert.equal(parseAuthors('Labov, William; Gumperz, John').length, 2);
});

test('BibTeX aller-retour', () => {
  const bib = `@article{labov1972,
  author = {Labov, William},
  title = {Sociolinguistic Patterns},
  year = {1972},
  journal = {Language},
  volume = {48}
}`;
  const [entry] = parseBibtex(bib);
  assert.equal(entry.title, 'Sociolinguistic Patterns');
  assert.equal(entry.type, 'article');
  assert.equal(entry.year, '1972');
  assert.equal(entry.authors, 'Labov, William');
  assert.match(toBibtex([entry]), /@article\{labov1972/);
});

test('RIS aller-retour', () => {
  const ris = `TY  - JOUR
AU  - Gumperz, John
TI  - Discourse Strategies
PY  - 1982
JO  - Studies in Interactional Sociolinguistics
SP  - 1
EP  - 225
ER  - `;
  const [entry] = parseRis(ris);
  assert.equal(entry.title, 'Discourse Strategies');
  assert.equal(entry.year, '1982');
  assert.equal(entry.pages, '1-225');
  assert.match(toRis([entry]), /TY {2}- JOUR/);
});

test('Citation APA article', () => {
  const s = { type: 'article', authors: 'Boutet, Josiane', title: 'Le travail langagier', year: '2008', container_title: 'Langage et société', volume: '3', issue: '125', pages: '5-25', doi: '', url: '' };
  const out = formatCitation(s, 'apa');
  assert.match(out, /Boutet, J\./);
  assert.match(out, /\(2008\)/);
  assert.match(out, /\*Langage et société\*/);
});

test('Citation ISO 690 ouvrage', () => {
  const s = { type: 'ouvrage', authors: 'Bourdieu, Pierre', title: 'Ce que parler veut dire', year: '1982', place: 'Paris', publisher: 'Fayard' };
  const out = formatCitation(s, 'iso690');
  assert.match(out, /BOURDIEU Pierre/);
  assert.match(out, /Paris : Fayard/);
  assert.match(out, /1982/);
});

test('authorsToString est réversible', () => {
  const s = 'Labov, William; Gumperz, John';
  assert.equal(authorsToString(parseAuthors(s)), s);
});
