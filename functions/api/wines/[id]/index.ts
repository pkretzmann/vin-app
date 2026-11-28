import { bad, json, str, int, num, today, WINE_LIST_SQL, type Fn } from '../../../../shared/server';
import { WINE_TYPES, type StockEntry, type Tasting, type WineDetail, type WineListItem } from '../../../../shared/types';

export const onRequestGet: Fn = async ({ params, env }) => {
  const id = String(params.id);
  const wine = await env.DB.prepare(`${WINE_LIST_SQL} WHERE w.id = ?`).bind(id).first<WineListItem>();
  if (!wine) return bad('Vin ikke fundet', 404);
  const [entries, tastings] = await env.DB.batch([
    env.DB.prepare(`SELECT * FROM stock_entry WHERE wine_id = ? ORDER BY entry_date DESC, created_at DESC`).bind(id),
    env.DB.prepare(`SELECT * FROM tasting WHERE wine_id = ? ORDER BY tasting_date DESC, created_at DESC`).bind(id),
  ]);
  const detail: WineDetail = {
    wine,
    entries: entries.results as unknown as StockEntry[],
    tastings: tastings.results as unknown as Tasting[],
  };
  return json(detail);
};

const EDITABLE = [
  'producer', 'name', 'vintage', 'type', 'style', 'age_years', 'bottled_year', 'country', 'region', 'appellation', 'grapes',
  'drink_from', 'drink_to', 'market_price', 'notes', 'photo_key',
] as const;
const INTS = new Set(['vintage', 'drink_from', 'drink_to', 'age_years', 'bottled_year']);

// PUT /api/wines/:id – delvis opdatering
export const onRequestPut: Fn = async ({ params, env, request }) => {
  const id = String(params.id);
  const body = (await request.json()) as Record<string, unknown>;
  const sets: string[] = [];
  const args: unknown[] = [];

  for (const key of EDITABLE) {
    if (!(key in body)) continue;
    let v: unknown;
    if (INTS.has(key)) v = int(body[key]);
    else if (key === 'market_price') v = num(body[key]);
    else v = str(body[key]);

    if ((key === 'producer' || key === 'name') && !v) return bad('Producent og navn skal udfyldes');
    if (key === 'type' && !WINE_TYPES.some((t) => t.value === v)) return bad('Ugyldig vintype');

    sets.push(`${key} = ?`);
    args.push(v);
    if (key === 'market_price') {
      sets.push('market_price_date = ?');
      args.push(v === null ? null : today());
    }
  }
  if (!sets.length) return bad('Intet at opdatere');
  sets.push(`updated_at = datetime('now')`);

  const res = await env.DB.prepare(`UPDATE wine SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...args, id)
    .run();
  if (!res.meta.changes) return bad('Vin ikke fundet', 404);
  return json({ ok: true });
};

// DELETE /api/wines/:id – kun tilladt når der ingen poster er (fejlregistrering)
export const onRequestDelete: Fn = async ({ params, env }) => {
  const id = String(params.id);
  const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM stock_entry WHERE wine_id = ?`).bind(id).first<number>('n');
  if (n) return bad('Vinen har lagerposter og kan ikke slettes');
  const wine = await env.DB.prepare(`SELECT photo_key FROM wine WHERE id = ?`).bind(id).first<{ photo_key: string | null }>();
  await env.DB.prepare(`DELETE FROM wine WHERE id = ?`).bind(id).run();
  if (wine?.photo_key) await env.PHOTOS.delete(wine.photo_key);
  return json({ ok: true });
};
