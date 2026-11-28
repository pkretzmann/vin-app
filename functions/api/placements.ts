import { json, type Fn } from '../../shared/server';

// Kendte placeringer og købssteder til autoudfyld
export const onRequestGet: Fn = async ({ env }) => {
  const [p, s] = await env.DB.batch([
    env.DB.prepare(`SELECT DISTINCT placement AS v FROM stock_entry WHERE placement IS NOT NULL ORDER BY 1`),
    env.DB.prepare(`SELECT DISTINCT store AS v FROM stock_entry WHERE store IS NOT NULL ORDER BY 1`),
  ]);
  return json({
    placements: (p.results as { v: string }[]).map((r) => r.v),
    stores: (s.results as { v: string }[]).map((r) => r.v),
  });
};
