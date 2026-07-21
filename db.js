import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'these.db');

// S'assure que le dossier de données existe
import fs from 'node:fs';
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------------------------------------------------------------------------
// Schéma
// ---------------------------------------------------------------------------
db.exec(`
CREATE TABLE IF NOT EXISTS chapters (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT DEFAULT '',
  word_goal   INTEGER DEFAULT 0,
  word_count  INTEGER DEFAULT 0,
  status      TEXT DEFAULT 'plan',        -- plan | brouillon | revision | final
  deadline    TEXT,                        -- ISO date (YYYY-MM-DD) ou NULL
  position    INTEGER DEFAULT 0,
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sources (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  cite_key        TEXT,                    -- clé BibTeX (ex. bourdieu1982)
  type            TEXT DEFAULT 'article',  -- article | ouvrage | chapitre | corpus | entretien | archive | these | rapport | web
  title           TEXT NOT NULL,
  authors         TEXT DEFAULT '',         -- "Nom, Prénom; Nom, Prénom"
  year            TEXT DEFAULT '',
  container_title TEXT DEFAULT '',         -- revue ou titre d'ouvrage collectif
  publisher       TEXT DEFAULT '',
  place           TEXT DEFAULT '',
  editor          TEXT DEFAULT '',
  volume          TEXT DEFAULT '',
  issue           TEXT DEFAULT '',
  pages           TEXT DEFAULT '',
  doi             TEXT DEFAULT '',
  url             TEXT DEFAULT '',
  theme           TEXT DEFAULT '',         -- littérature | terrain | corpus | méthodo
  keywords        TEXT DEFAULT '',         -- concepts, séparés par des virgules
  reading_status  TEXT DEFAULT 'a_lire',   -- a_lire | en_cours | lu
  citation_status TEXT DEFAULT 'non_cite', -- non_cite | cite
  notes           TEXT DEFAULT '',
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

-- Rattachement des sources aux chapitres (relation N–N)
CREATE TABLE IF NOT EXISTS chapter_sources (
  chapter_id INTEGER NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  source_id  INTEGER NOT NULL REFERENCES sources(id)  ON DELETE CASCADE,
  PRIMARY KEY (chapter_id, source_id)
);

CREATE INDEX IF NOT EXISTS idx_sources_reading  ON sources(reading_status);
CREATE INDEX IF NOT EXISTS idx_sources_theme    ON sources(theme);
CREATE INDEX IF NOT EXISTS idx_chapters_position ON chapters(position);
`);

export default db;
