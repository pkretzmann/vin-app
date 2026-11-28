import { bad, json, type Fn } from '../../../../shared/server';
import { purchaseStatement, readPurchase } from '../../../../shared/stock';

// POST /api/wines/:id/purchase  PurchaseInput
export const onRequestPost: Fn = async ({ params, env, request, data }) => {
  const id = String(params.id);
  const exists = await env.DB.prepare(`SELECT 1 AS x FROM wine WHERE id = ?`).bind(id).first('x');
  if (!exists) return bad('Vin ikke fundet', 404);
  const p = readPurchase((await request.json()) as Record<string, unknown>);
  if ('error' in p) return bad(p.error);
  await purchaseStatement(env.DB, id, p, data.user).run();
  return json({ ok: true }, 201);
};
