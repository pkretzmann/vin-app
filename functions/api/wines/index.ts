import { bad, json, uuid, str, int, num, today, WINE_LIST_SQL, type Fn } from '../../../shared/server';
import { WINE_TYPES, type WineListItem } from '../../../shared/types';
import { purchaseStatement, readPurchase } from '../../../shared/stock';

// GET /api/wines?q=&type=&filter=instock|drinknow|all
export const onRequestGet: Fn = async ({ request, env }) => {
  const url = new URL(request.url);
  const q = str(url.searchParams.get('q'));
  const type = str(url.searchParams.get('type'));
  const filter = url.searchParams.get('filter') ?? 'instock';
  const year = new Date().getFullYear();

  const where: string[] = [];
  const args: unknown[] = [];
  if (q) {
    where.push(`(w.producer LIKE ?1 OR w.name LIKE ?1 OR w.region LIKE ?1 OR w.appellation LIKE ?1
                 OR w.country LIKE ?1 OR w.grapes LIKE ?1 OR w.style LIKE ?1 OR CAST(w.vintage AS TEXT) = ?2)`);
    args.push(`%${q}%`, q);
  }
  if (type) {
    where.push(`w.type = ?${args.length + 1}`);
    args.push(type);
  }
  const style = str(url.searchParams.get('style'));
  if (style) {
    where.push(`w.style = ?${args.length + 1} COLLATE NOCASE`);
    args.push(style);
  }

  let sql = `SELECT * FROM (${WINE_LIST_SQL}${where.length ? ' WHERE ' + where.join(' AND ') : ''}) x`;
  if (filter === 'instock') sql += ' WHERE on_hand > 0 ORDER BY producer, name, vintage';
  else if (filter === 'drinknow')
    sql += ` WHERE on_hand > 0 AND drink_to IS NOT NULL AND drink_to <= ${year + 1} ORDER BY drink_to, producer`;
  else sql += ' ORDER BY producer, name, vintage';

  const { results } = await env.DB.prepare(sql).bind(...args).all<WineListItem>();
  return json(results);
};

// POST /api/wines  { wine: WineFields & {photo_key?, market_price?}, purchase?: PurchaseInput }
export const onRequestPost: Fn = async ({ request, env, data }) => {
  const body = (await request.json()) as { wine: Record<string, unknown>; purchase?: Record<string, unknown> };
  const w = body.wine ?? {};
  const producer = str(w.producer);
  const name = str(w.name);
  const type = str(w.type);
  if (!producer || !name) return bad('Producent og navn skal udfyldes');
  if (!type || !WINE_TYPES.some((t) => t.value === type)) return bad('Ugyldig vintype');

  const id = uuid();
  const marketPrice = num(w.market_price);
  const stmts = [
    env.DB.prepare(
      `INSERT INTO wine (id, producer, name, vintage, type, style, age_years, bottled_year, country, region,
         appellation, grapes, drink_from, drink_to, market_price, market_price_date, photo_key, notes, created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(
      id,
      producer,
      name,
      int(w.vintage),
      type,
      str(w.style),
      int(w.age_years),
      int(w.bottled_year),
      str(w.country),
      str(w.region),
      str(w.appellation),
      str(w.grapes),
      int(w.drink_from),
      int(w.drink_to),
      marketPrice,
      marketPrice !== null ? today() : null,
      str(w.photo_key),
      str(w.notes),
      data.user,
    ),
  ];

  if (body.purchase) {
    const p = readPurchase(body.purchase);
    if ('error' in p) return bad(p.error);
    stmts.push(purchaseStatement(env.DB, id, p, data.user));
  }

  await env.DB.batch(stmts);
  return json({ id }, 201);
};
