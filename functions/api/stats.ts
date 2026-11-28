import { json, type Fn } from '../../shared/server';
import type { Stats } from '../../shared/types';

export const onRequestGet: Fn = async ({ env }) => {
  const year = new Date().getFullYear();
  const db = env.DB;

  const onHand = `(SELECT wine_id, SUM(quantity) AS q FROM stock_entry GROUP BY wine_id HAVING q > 0)`;

  const [totals, byType, byCountry, byYear, byMonth] = await db.batch([
    db.prepare(`
      SELECT
        COALESCE(SUM(oh.q), 0) AS bottles,
        COUNT(*) AS wines,
        COALESCE(SUM(CASE WHEN w.market_price IS NOT NULL THEN oh.q * w.market_price END), 0) AS market_value,
        COALESCE(SUM(CASE WHEN w.market_price IS NOT NULL THEN oh.q END), 0) AS market_value_coverage,
        COALESCE(SUM(CASE WHEN w.drink_to IS NOT NULL AND w.drink_to <= ${year + 1} THEN oh.q END), 0) AS drink_now,
        (SELECT COALESCE(SUM(remaining * COALESCE(unit_cost, 0)), 0) FROM stock_entry
          WHERE entry_type = 'purchase' AND remaining > 0) AS fifo_value
      FROM ${onHand} oh JOIN wine w ON w.id = oh.wine_id`),
    db.prepare(`SELECT w.type, SUM(oh.q) AS bottles FROM ${onHand} oh JOIN wine w ON w.id = oh.wine_id
                GROUP BY w.type ORDER BY bottles DESC`),
    db.prepare(`SELECT COALESCE(w.country, 'Ukendt') AS country, SUM(oh.q) AS bottles FROM ${onHand} oh
                JOIN wine w ON w.id = oh.wine_id GROUP BY 1 ORDER BY bottles DESC`),
    db.prepare(`
      SELECT substr(e.entry_date, 1, 4) AS year, -SUM(e.quantity) AS bottles,
        COALESCE((SELECT SUM(a.quantity * COALESCE(p.unit_cost, 0))
          FROM stock_application a JOIN stock_entry p ON p.id = a.purchase_entry_id
          JOIN stock_entry c ON c.id = a.consume_entry_id
          WHERE c.entry_type = 'consume' AND substr(c.entry_date, 1, 4) = substr(e.entry_date, 1, 4)), 0) AS cost
      FROM stock_entry e WHERE e.entry_type = 'consume' GROUP BY 1 ORDER BY 1 DESC`),
    db.prepare(`
      SELECT substr(entry_date, 1, 7) AS month, -SUM(quantity) AS bottles
      FROM stock_entry WHERE entry_type = 'consume' AND entry_date >= date('now', '-12 months')
      GROUP BY 1 ORDER BY 1`),
  ]);

  const t = totals.results[0] as Record<string, number>;
  const stats: Stats = {
    bottles: t.bottles,
    wines: t.wines,
    fifo_value: t.fifo_value,
    market_value: t.market_value,
    market_value_coverage: t.market_value_coverage,
    drink_now: t.drink_now,
    by_type: byType.results as unknown as Stats['by_type'],
    by_country: byCountry.results as unknown as Stats['by_country'],
    consumed_by_year: byYear.results as unknown as Stats['consumed_by_year'],
    consumed_by_month: byMonth.results as unknown as Stats['consumed_by_month'],
  };
  return json(stats);
};
