PRAGMA foreign_keys=ON;
PRAGMA application_id=1095649992;
PRAGMA user_version=1;
CREATE TABLE credits (name TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE words (
  id TEXT PRIMARY KEY, reading TEXT NOT NULL, spelling TEXT NOT NULL, category TEXT NOT NULL,
  reference TEXT NOT NULL, language TEXT NOT NULL CHECK(language IN ('EN','DE')),
  arabic TEXT NOT NULL, source INTEGER NOT NULL CHECK(source IN (18,19)), gender TEXT NOT NULL,
  position INTEGER NOT NULL UNIQUE
);
CREATE INDEX by_reading ON words(reading);
CREATE INDEX by_meaning ON words(arabic);
CREATE TABLE signs (
  glyph TEXT PRIMARY KEY, gardiner TEXT UNIQUE NOT NULL, role TEXT NOT NULL,
  arabic TEXT NOT NULL, reading TEXT NOT NULL, description TEXT NOT NULL, position INTEGER NOT NULL UNIQUE
);
CREATE TABLE examples (
  id INTEGER PRIMARY KEY, spelling TEXT NOT NULL, reading TEXT NOT NULL,
  german TEXT NOT NULL, arabic TEXT NOT NULL, date_start TEXT NOT NULL,
  date_end TEXT NOT NULL, position INTEGER NOT NULL UNIQUE
);
CREATE TABLE tokens (
  example_id INTEGER NOT NULL REFERENCES examples(id),
  position INTEGER NOT NULL,
  source_id TEXT NOT NULL,
  word_id TEXT REFERENCES words(id),
  PRIMARY KEY (example_id, position),
  CHECK(word_id IS NULL OR word_id=source_id)
) WITHOUT ROWID;
CREATE INDEX by_word ON tokens(word_id,example_id);
CREATE TABLE revisions (
  revision INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('words','signs','examples')),
  record_id TEXT NOT NULL,
  before_text TEXT NOT NULL,
  after_text TEXT NOT NULL,
  source_note TEXT NOT NULL,
  modified TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX history ON revisions(kind,record_id,revision);
CREATE VIEW missing_lemmas AS
  SELECT source_id, count(*) AS occurrences FROM tokens WHERE word_id IS NULL GROUP BY source_id;
CREATE VIEW coverage AS
  SELECT 'words' AS kind, count(*) AS total, sum(arabic!='') AS translated FROM words
  UNION ALL SELECT 'signs', count(*), sum(arabic!='') FROM signs
  UNION ALL SELECT 'examples', count(*), sum(arabic!='') FROM examples;
