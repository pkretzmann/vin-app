<script lang="ts">
  import { untrack } from 'svelte';
  import type { PurchaseInput, WineDetail } from '../../shared/types';
  import { api } from '../lib/api';
  import { ageOrVintage, date, drinkWindow, money, stars, today, typeLabel } from '../lib/format';
  import { userName } from '../lib/users.svelte';
  import { go } from '../lib/router.svelte';
  import Sheet from '../components/Sheet.svelte';
  import StarRating from '../components/StarRating.svelte';
  import PurchaseFields from '../components/PurchaseFields.svelte';

  let { id, action }: { id: string; action?: string } = $props();

  let d = $state<WineDetail | null>(null);
  let error = $state('');
  let sheet = $state<'consume' | 'purchase' | null>(untrack(() => action) === 'koeb' ? 'purchase' : null);
  let busy = $state(false);
  let toast = $state('');

  let purchase = $state<PurchaseInput>({ quantity: 1, unit_cost: null, entry_date: today(), store: null, placement: null });
  let consume = $state({
    quantity: 1, entry_date: today(), placement: '' as string, adjust: false,
    rating: null as number | null, note: '', food: '',
  });

  async function load() {
    try {
      d = await api.wine(id);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  load();

  // Åbne køb grupperet pr. placering
  const byPlacement = $derived.by(() => {
    const m = new Map<string, number>();
    for (const e of d?.entries ?? []) {
      if (e.entry_type === 'purchase' && (e.remaining ?? 0) > 0) {
        const k = e.placement ?? 'Uden placering';
        m.set(k, (m.get(k) ?? 0) + (e.remaining ?? 0));
      }
    }
    return [...m.entries()];
  });

  const w = $derived(d ? drinkWindow(d.wine.drink_from, d.wine.drink_to) : null);

  async function doPurchase(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      await api.purchase(id, $state.snapshot(purchase));
      sheet = null;
      flash(`${purchase.quantity} flaske(r) lagt på lager`);
      purchase = { ...purchase, quantity: 1 };
      history.replaceState(null, '', `#/vin/${id}`);
      await load();
    } catch (err) {
      alertError(err);
    } finally {
      busy = false;
    }
  }

  async function doConsume(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      const c = $state.snapshot(consume);
      const res = await api.consume(id, {
        quantity: c.quantity,
        entry_date: c.entry_date,
        entry_type: c.adjust ? 'adjust' : 'consume',
        placement: c.placement || null,
        rating: c.adjust ? null : c.rating,
        note: c.adjust ? null : c.note,
        food: c.adjust ? null : c.food,
      });
      sheet = null;
      flash(c.adjust ? 'Lager reguleret' : `Skål! Kostpris ${money(res.cost)}`);
      consume = { ...consume, quantity: 1, rating: null, note: '', food: '', adjust: false };
      await load();
    } catch (err) {
      alertError(err);
    } finally {
      busy = false;
    }
  }

  async function remove() {
    if (!confirm('Slet vinen? Det kan kun lade sig gøre, når der ingen lagerposter er.')) return;
    try {
      await api.deleteWine(id);
      go('#/');
    } catch (err) {
      alertError(err);
    }
  }

  function alertError(err: unknown) {
    error = (err as Error).message;
  }

  function flash(msg: string) {
    toast = msg;
    setTimeout(() => (toast = ''), 2500);
  }

  const entryLabel = { purchase: 'Køb', consume: 'Drukket', adjust: 'Regulering' };
</script>

{#if error}<p class="error" onclick={() => (error = '')} role="presentation">{error}</p>{/if}

{#if d}
  {@const wine = d.wine}
  <article class="detail">
    <div class="hero">
      {#if wine.photo_key}
        <img src={api.photoUrl(wine.photo_key)} alt="Etiket" />
      {:else}
        <div class="noimg type-{wine.type}"></div>
      {/if}
      <div>
        <span class="pill type-{wine.type}">{typeLabel(wine.type)}{wine.style ? ` · ${wine.style}` : ''}</span>
        <h1>{wine.producer}</h1>
        <p class="sub">{wine.name} · {ageOrVintage(wine)}</p>
        {#if w}<p class="win {w.tone}">{w.label}</p>{/if}
        {#if wine.avg_rating}
          <StarRating value={Math.round(wine.avg_rating)} readonly size={20} />
        {/if}
      </div>
    </div>

    <div class="kpis">
      <div><strong>{wine.on_hand}</strong><small>på lager</small></div>
      <div><strong>{money(wine.fifo_value)}</strong><small>kostværdi (FIFO)</small></div>
      <div>
        <strong>{wine.market_price ? money(wine.market_price * wine.on_hand) : '–'}</strong>
        <small>markedsværdi{wine.market_price_date ? ` (${date(wine.market_price_date)})` : ''}</small>
      </div>
    </div>

    <div class="actions">
      <button class="primary" disabled={wine.on_hand < 1} onclick={() => (sheet = 'consume')}>🍷 Drik en flaske</button>
      <button onclick={() => (sheet = 'purchase')}>+ Tilføj flere</button>
    </div>

    {#if byPlacement.length}
      <section>
        <h3>Placering</h3>
        <ul class="plain">
          {#each byPlacement as [p, n]}<li>📍 {p} <span class="muted">– {n} stk</span></li>{/each}
        </ul>
      </section>
    {/if}

    <section>
      <h3>Om vinen</h3>
      <dl>
        {#if wine.style}<dt>Stil</dt><dd>{wine.style}</dd>{/if}
        {#if wine.age_years}<dt>Alder</dt><dd>{wine.age_years} år</dd>{/if}
        {#if wine.bottled_year}<dt>Aftappet</dt><dd>{wine.bottled_year}</dd>{/if}
        {#if wine.country}<dt>Land</dt><dd>{wine.country}</dd>{/if}
        {#if wine.region}<dt>Region</dt><dd>{wine.region}</dd>{/if}
        {#if wine.appellation}<dt>Appellation</dt><dd>{wine.appellation}</dd>{/if}
        {#if wine.grapes}<dt>Druer</dt><dd>{wine.grapes}</dd>{/if}
        {#if wine.notes}<dt>Noter</dt><dd>{wine.notes}</dd>{/if}
      </dl>
      <a href="#/vin/{wine.id}/rediger">Rediger oplysninger</a>
    </section>

    {#if d.tastings.length}
      <section>
        <h3>Smagsnoter</h3>
        {#each d.tastings as t}
          <div class="tasting">
            <div class="row">
              <span class="muted">{date(t.tasting_date)} · {userName(t.user)}</span>
              {#if t.rating}<span title="{stars(t.rating)} stjerner"><StarRating value={t.rating} readonly size={16} /></span>{/if}
            </div>
            {#if t.note}<p>{t.note}</p>{/if}
            {#if t.food}<p class="muted">🍽 {t.food}</p>{/if}
          </div>
        {/each}
      </section>
    {/if}

    <section>
      <h3>Lagerposter</h3>
      <table>
        <thead><tr><th>Dato</th><th>Type</th><th class="r">Antal</th><th class="r">Pris</th><th>Af</th></tr></thead>
        <tbody>
          {#each d.entries as e}
            <tr>
              <td>{date(e.entry_date)}</td>
              <td>
                {entryLabel[e.entry_type]}
                {#if e.entry_type === 'purchase' && e.store}<br /><small class="muted">{e.store}</small>{/if}
              </td>
              <td class="r">{e.quantity > 0 ? '+' : ''}{e.quantity}
                {#if e.entry_type === 'purchase'}<br /><small class="muted">rest {e.remaining}</small>{/if}
              </td>
              <td class="r">{e.unit_cost !== null ? money(e.unit_cost) : ''}</td>
              <td>{userName(e.user)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if !d.entries.length}
        <button class="danger" onclick={remove}>Slet vin</button>
      {/if}
    </section>
  </article>
{/if}

{#if sheet === 'purchase'}
  <Sheet title="Tilføj flere" onclose={() => (sheet = null)}>
    <form onsubmit={doPurchase} class="sheetform">
      <PurchaseFields bind:value={purchase} />
      <button class="primary" type="submit" disabled={busy}>Læg på lager</button>
    </form>
  </Sheet>
{/if}

{#if sheet === 'consume' && d}
  <Sheet title="Drik en flaske" onclose={() => (sheet = null)}>
    <form onsubmit={doConsume} class="sheetform">
      <div class="grid">
        <label>Antal
          <input type="number" inputmode="numeric" min="1" max={d.wine.on_hand} bind:value={consume.quantity} />
        </label>
        <label>Dato <input type="date" bind:value={consume.entry_date} /></label>
      </div>
      {#if byPlacement.length > 1}
        <label>Taget fra
          <select bind:value={consume.placement}>
            <option value="">Ældste først (FIFO)</option>
            {#each byPlacement as [p]}<option value={p === 'Uden placering' ? '' : p}>{p}</option>{/each}
          </select>
        </label>
      {/if}
      <label class="toggle">
        <input type="checkbox" bind:checked={consume.adjust} /> Regulering (knust, givet væk, fejl) – ikke drukket
      </label>
      {#if !consume.adjust}
        <div class="rating"><span>Rating</span><StarRating bind:value={consume.rating} /></div>
        <label>Smagsnote <textarea rows="3" bind:value={consume.note}></textarea></label>
        <label>Serveret til <input bind:value={consume.food} placeholder="Fx lammekølle" /></label>
      {/if}
      <button class="primary" type="submit" disabled={busy}>{consume.adjust ? 'Regulér' : 'Gem'}</button>
    </form>
  </Sheet>
{/if}

{#if toast}<div class="toast">{toast}</div>{/if}

<style>
  .hero { display: grid; grid-template-columns: 110px 1fr; gap: 16px; align-items: start; }
  .hero img, .noimg { width: 110px; height: 150px; object-fit: cover; border-radius: 12px; background: var(--tint); }
  .hero h1 { margin: 6px 0 0; font-size: 1.4rem; }
  .sub { margin: 2px 0 6px; color: var(--muted); }
  .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 16px 0; }
  .kpis div { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; }
  .kpis strong { font-size: 1.1rem; }
  .kpis small { color: var(--muted); font-size: 0.72rem; }
  .actions { display: flex; gap: 10px; }
  .actions button { flex: 1; }
  section { margin-top: 22px; }
  h3 { margin: 0 0 8px; font-size: 1rem; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; margin: 0 0 8px; }
  dt { color: var(--muted); }
  dd { margin: 0; }
  .plain { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
  .tasting { padding: 10px 0; border-bottom: 1px solid var(--line); }
  .tasting p { margin: 4px 0 0; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
  th, td { text-align: left; padding: 6px 4px; border-bottom: 1px solid var(--line); vertical-align: top; }
  .r { text-align: right; }
  .sheetform { display: grid; gap: 12px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .toggle { display: flex; flex-direction: row; gap: 8px; align-items: center; font-size: 0.9rem; }
  .rating { display: flex; align-items: center; justify-content: space-between; }
  .danger { margin-top: 12px; }
</style>
