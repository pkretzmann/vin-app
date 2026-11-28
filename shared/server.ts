// Hjælpefunktioner til Pages Functions

export interface Env {
  DB: D1Database;
  PHOTOS: R2Bucket;
  AI?: Ai; // Workers AI-binding (gratis dagskvote)
  ANTHROPIC_API_KEY?: string; // valgfri – Claude som alternativ/reserve
  CLAUDE_MODEL?: string;
  WORKERS_AI_MODEL?: string;
  SCAN_PROVIDER?: 'auto' | 'workers-ai' | 'claude';
  DEV_USER?: string; // kun lokalt (.dev.vars) – må ikke sættes i produktion
}

export interface Data extends Record<string, unknown> {
  user: string;
}

export type Fn = PagesFunction<Env, string, Data>;

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

export const bad = (message: string, status = 400) => json({ error: message }, status);

export const uuid = () => crypto.randomUUID();

export const today = () => new Date().toISOString().slice(0, 10);

export const str = (v: unknown): string | null => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

export const int = (v: unknown): number | null => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
};

export const num = (v: unknown): number | null => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** SELECT der giver vinliste med beholdning, FIFO-værdi, gennemsnitsrating og placeringer. */
export const WINE_LIST_SQL = `
SELECT w.*,
  COALESCE((SELECT SUM(e.quantity) FROM stock_entry e WHERE e.wine_id = w.id), 0) AS on_hand,
  COALESCE((SELECT SUM(e.remaining * COALESCE(e.unit_cost, 0)) FROM stock_entry e
            WHERE e.wine_id = w.id AND e.entry_type = 'purchase' AND e.remaining > 0), 0) AS fifo_value,
  (SELECT AVG(t.rating) FROM tasting t WHERE t.wine_id = w.id AND t.rating IS NOT NULL) AS avg_rating,
  (SELECT GROUP_CONCAT(DISTINCT e.placement) FROM stock_entry e
            WHERE e.wine_id = w.id AND e.entry_type = 'purchase' AND e.remaining > 0 AND e.placement IS NOT NULL) AS placements
FROM wine w`;
