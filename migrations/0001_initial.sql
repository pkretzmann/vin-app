-- Vin-app D1 schema (migrering 0001 – idempotent, så den også kan køres mod en database oprettet med den gamle schema.sql)
-- Beholdning = sum af lagerposter. Køb har restantal (remaining) til FIFO-udligning.

CREATE TABLE IF NOT EXISTS wine (
  id                TEXT PRIMARY KEY,
  producer          TEXT NOT NULL,
  name              TEXT NOT NULL,
  vintage           INTEGER,              -- NULL = NV (uden årgang)
  type              TEXT NOT NULL CHECK (type IN ('red','white','rose','sparkling','dessert','fortified','other')),
  country           TEXT,
  region            TEXT,
  appellation       TEXT,
  grapes            TEXT,                 -- kommasepareret
  drink_from        INTEGER,
  drink_to          INTEGER,
  market_price      REAL,                 -- pr. flaske, manuelt
  market_price_date TEXT,
  photo_key         TEXT,                 -- R2-nøgle
  notes             TEXT,
  created_by        TEXT NOT NULL,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_wine_drink_to ON wine(drink_to);

CREATE TABLE IF NOT EXISTS stock_entry (
  id          TEXT PRIMARY KEY,
  wine_id     TEXT NOT NULL REFERENCES wine(id) ON DELETE CASCADE,
  entry_date  TEXT NOT NULL,             -- YYYY-MM-DD
  entry_type  TEXT NOT NULL CHECK (entry_type IN ('purchase','consume','adjust')),
  quantity    INTEGER NOT NULL,          -- + ved køb, − ved udtag/regulering
  unit_cost   REAL,                      -- kun køb
  store       TEXT,                      -- kun køb
  placement   TEXT,                      -- kun køb
  remaining   INTEGER CHECK (remaining IS NULL OR remaining >= 0), -- kun køb: restantal til FIFO
  user        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_entry_wine ON stock_entry(wine_id, entry_type, entry_date);
CREATE INDEX IF NOT EXISTS ix_entry_open ON stock_entry(wine_id, remaining) WHERE entry_type = 'purchase';

-- Udligning: hvilke køb et udtag har forbrugt (FIFO)
CREATE TABLE IF NOT EXISTS stock_application (
  consume_entry_id  TEXT NOT NULL REFERENCES stock_entry(id) ON DELETE CASCADE,
  purchase_entry_id TEXT NOT NULL REFERENCES stock_entry(id) ON DELETE CASCADE,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (consume_entry_id, purchase_entry_id)
);

CREATE TABLE IF NOT EXISTS tasting (
  id              TEXT PRIMARY KEY,
  stock_entry_id  TEXT REFERENCES stock_entry(id) ON DELETE SET NULL,
  wine_id         TEXT NOT NULL REFERENCES wine(id) ON DELETE CASCADE,
  tasting_date    TEXT NOT NULL,
  user            TEXT NOT NULL,
  rating          INTEGER CHECK (rating BETWEEN 1 AND 10),  -- 1..10 = 0,5..5 stjerner
  note            TEXT,
  food            TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS ix_tasting_wine ON tasting(wine_id);
