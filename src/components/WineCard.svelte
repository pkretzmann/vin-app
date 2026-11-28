<script lang="ts">
  import type { WineListItem } from '../../shared/types';
  import { api } from '../lib/api';
  import { ageOrVintage, drinkWindow, money, stars, typeLabel } from '../lib/format';
  let { wine }: { wine: WineListItem } = $props();
  const w = $derived(drinkWindow(wine.drink_from, wine.drink_to));
</script>

<a class="card" href="#/vin/{wine.id}">
  <div class="thumb type-{wine.type}">
    {#if wine.photo_key}
      <img src={api.photoUrl(wine.photo_key)} alt="" loading="lazy" />
    {/if}
  </div>
  <div class="body">
    <div class="title">{wine.producer}</div>
    <div class="sub">{wine.name} · {ageOrVintage(wine)}</div>
    <div class="meta">
      <span class="pill type-{wine.type}">{wine.style ?? typeLabel(wine.type)}</span>
      {#if wine.region || wine.country}<span>{wine.region ?? wine.country}</span>{/if}
      {#if wine.avg_rating}<span>★ {stars(Math.round(wine.avg_rating))}</span>{/if}
    </div>
    <div class="meta">
      <span class="win {w.tone}">{w.label}</span>
      {#if wine.placements}<span>📍 {wine.placements.split(',').join(', ')}</span>{/if}
    </div>
  </div>
  <div class="qty">
    <strong>{wine.on_hand}</strong>
    <small>{money(wine.fifo_value)}</small>
  </div>
</a>

<style>
  .card {
    display: grid; grid-template-columns: 56px 1fr auto; gap: 12px; align-items: center;
    padding: 12px; background: var(--card); border-radius: 14px; color: inherit; text-decoration: none;
    border: 1px solid var(--line);
  }
  .thumb { width: 56px; height: 72px; border-radius: 8px; overflow: hidden; background: var(--tint); }
  .thumb img { width: 100%; height: 100%; object-fit: cover; }
  .title { font-weight: 600; }
  .sub { color: var(--muted); font-size: 0.92rem; }
  .meta { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 0.8rem; color: var(--muted); margin-top: 4px; }
  .qty { text-align: right; display: flex; flex-direction: column; }
  .qty strong { font-size: 1.4rem; }
  .qty small { color: var(--muted); font-size: 0.75rem; }
</style>
