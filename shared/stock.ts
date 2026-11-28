// Lagerlogik: køb og FIFO-udligning af udtag.
// Ligger uden for functions/, så Pages ikke laver en route af den.
import { int, num, str, today, uuid } from './server';
import type { PurchaseInput } from './types';

export function readPurchase(b: Record<string, unknown>): PurchaseInput | { error: string } {
  const quantity = int(b.quantity);
  if (!quantity || quantity < 1) return { error: 'Antal skal være mindst 1' };
  const unit_cost = num(b.unit_cost);
  if (unit_cost !== null && unit_cost < 0) return { error: 'Pris kan ikke være negativ' };
  return {
    quantity,
    unit_cost,
    entry_date: str(b.entry_date) ?? today(),
    store: str(b.store),
    placement: str(b.placement),
  };
}

export function purchaseStatement(db: D1Database, wineId: string, p: PurchaseInput, user: string) {
  return db
    .prepare(
      `INSERT INTO stock_entry (id, wine_id, entry_date, entry_type, quantity, unit_cost, store, placement, remaining, user)
       VALUES (?,?,?,'purchase',?,?,?,?,?,?)`,
    )
    .bind(uuid(), wineId, p.entry_date, p.quantity, p.unit_cost, p.store, p.placement, p.quantity, user);
}

interface OpenPurchase {
  id: string;
  remaining: number;
  unit_cost: number | null;
  placement: string | null;
}

/**
 * Bygger statements for et udtag med FIFO-udligning (ældste køb først).
 * Er en placering angivet, udlignes først mod køb på den placering, derefter resten FIFO.
 * Returnerer statements + id på udtagsposten + kostpris for udtaget.
 */
export async function consumeStatements(
  db: D1Database,
  wineId: string,
  quantity: number,
  entryDate: string,
  entryType: 'consume' | 'adjust',
  user: string,
  placement: string | null,
) {
  const { results: open } = await db
    .prepare(
      `SELECT id, remaining, unit_cost, placement FROM stock_entry
       WHERE wine_id = ? AND entry_type = 'purchase' AND remaining > 0
       ORDER BY entry_date, created_at, id`,
    )
    .bind(wineId)
    .all<OpenPurchase>();

  const available = open.reduce((s, o) => s + o.remaining, 0);
  if (available < quantity) {
    return { error: `Kun ${available} flaske(r) på lager` } as const;
  }

  const ordered = placement
    ? [...open.filter((o) => o.placement === placement), ...open.filter((o) => o.placement !== placement)]
    : open;

  const consumeId = uuid();
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO stock_entry (id, wine_id, entry_date, entry_type, quantity, user) VALUES (?,?,?,?,?,?)`,
      )
      .bind(consumeId, wineId, entryDate, entryType, -quantity, user),
  ];

  let left = quantity;
  let cost = 0;
  for (const o of ordered) {
    if (left === 0) break;
    const take = Math.min(left, o.remaining);
    left -= take;
    cost += take * (o.unit_cost ?? 0);
    stmts.push(
      db
        .prepare(`INSERT INTO stock_application (consume_entry_id, purchase_entry_id, quantity) VALUES (?,?,?)`)
        .bind(consumeId, o.id, take),
      // CHECK (remaining >= 0) i skemaet ruller hele batchen tilbage ved samtidigt overtræk
      db.prepare(`UPDATE stock_entry SET remaining = remaining - ? WHERE id = ?`).bind(take, o.id),
    );
  }

  return { stmts, consumeId, cost } as const;
}
