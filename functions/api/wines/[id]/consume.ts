import { bad, json, int, str, today, uuid, type Fn } from '../../../../shared/server';
import { consumeStatements } from '../../../../shared/stock';

// POST /api/wines/:id/consume  { quantity, entry_date?, entry_type?, placement?, rating?, note?, food? }
export const onRequestPost: Fn = async ({ params, env, request, data }) => {
  const id = String(params.id);
  const b = (await request.json()) as Record<string, unknown>;
  const quantity = int(b.quantity) ?? 1;
  if (quantity < 1) return bad('Antal skal være mindst 1');
  const entryType = b.entry_type === 'adjust' ? 'adjust' : 'consume';
  const entryDate = str(b.entry_date) ?? today();

  const rating = int(b.rating);
  if (rating !== null && (rating < 1 || rating > 10)) return bad('Rating skal være 1–10 (halve stjerner)');

  const r = await consumeStatements(env.DB, id, quantity, entryDate, entryType, data.user, str(b.placement));
  if ('error' in r) return bad(r.error!, 409);

  const note = str(b.note);
  const food = str(b.food);
  const stmts = [...r.stmts];
  if (entryType === 'consume' && (rating !== null || note || food)) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO tasting (id, stock_entry_id, wine_id, tasting_date, user, rating, note, food) VALUES (?,?,?,?,?,?,?,?)`,
      ).bind(uuid(), r.consumeId, id, entryDate, data.user, rating, note, food),
    );
  }

  await env.DB.batch(stmts);
  return json({ ok: true, cost: r.cost }, 201);
};
