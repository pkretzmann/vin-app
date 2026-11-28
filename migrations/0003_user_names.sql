-- Visningsnavne pr. bruger (e-mail fra Cloudflare Access), fx susm@… → "Sussi"
CREATE TABLE IF NOT EXISTS app_user (
  email        TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
