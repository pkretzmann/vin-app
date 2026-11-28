<script lang="ts">
  import type { WineListItem } from '../../shared/types';
  import { STYLES, WINE_TYPES, type WineType } from '../../shared/types';
  import { api } from '../lib/api';
  import WineCard from '../components/WineCard.svelte';

  let { mode }: { mode: 'instock' | 'drinknow' } = $props();

  let q = $state('');
  let type = $state('');
  let style = $state('');
  const styleOptions = $derived(type ? (STYLES[type as WineType] ?? []) : []);
  let showAll = $state(false);
  let wines = $state<WineListItem[]>([]);
  let loading = $state(true);
  let error = $state('');

  let timer: ReturnType<typeof setTimeout>;
  $effect(() => {
    const params = { q, type, style, filter: mode === 'drinknow' ? 'drinknow' : showAll ? 'all' : 'instock' } as const;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      loading = true;
      try {
        wines = await api.wines(params);
        error = '';
      } catch (e) {
        error = (e as Error).message;
      } finally {
        loading = false;
      }
    }, q ? 250 : 0);
  });

  const total = $derived(wines.reduce((s, w) => s + w.on_hand, 0));
</script>

<header class="page">
  <h1>{mode === 'drinknow' ? 'Drik nu' : 'Lager'}</h1>
  <span class="muted">{total} flasker · {wines.length} vine</span>
</header>

{#if mode === 'instock'}
  <input class="search" type="search" placeholder="Søg producent, navn, region, drue, årgang…" bind:value={q} />
  <div class="chips">
    <button class:active={type === ''} onclick={() => { type = ''; style = ''; }}>Alle</button>
    {#each WINE_TYPES as t}
      <button class:active={type === t.value} onclick={() => { type = type === t.value ? '' : t.value; style = ''; }}>{t.label}</button>
    {/each}
  </div>
  {#if styleOptions.length}
    <div class="chips sub">
      {#each styleOptions as s}
        <button class:active={style === s} onclick={() => (style = style === s ? '' : s)}>{s}</button>
      {/each}
    </div>
  {/if}
  <label class="toggle"><input type="checkbox" bind:checked={showAll} /> Vis også vine uden beholdning</label>
{:else}
  <p class="muted">Vine hvor "drik senest" er i år, næste år eller allerede passeret.</p>
{/if}

{#if error}<p class="error">{error}</p>{/if}

<div class="list">
  {#each wines as w (w.id)}
    <WineCard wine={w} />
  {:else}
    {#if !loading}
      <p class="empty">
        {mode === 'drinknow' ? 'Ingen vine skal drikkes lige nu.' : 'Ingen vine endnu – tryk på Scan for at komme i gang.'}
      </p>
    {/if}
  {/each}
</div>

{#if mode === 'instock'}
  <a class="fab-secondary" href="#/ny">+ Tilføj manuelt</a>
{/if}

<style>
  .search { width: 100%; margin-bottom: 10px; }
  /* Ombryd på flere linjer i stedet for vandret scroll – på iPhone på højkant kan man så se alle valg */
  .chips { display: flex; flex-wrap: wrap; gap: 6px; padding-bottom: 6px; }
  .chips button { white-space: nowrap; }
  .chips.sub button { font-size: 0.78rem; padding: 4px 10px; }
  .toggle { display: flex; gap: 8px; align-items: center; font-size: 0.85rem; color: var(--muted); margin: 6px 0 12px; }
  .list { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
  .empty { color: var(--muted); text-align: center; padding: 40px 0; grid-column: 1 / -1; }
  .fab-secondary { display: block; text-align: center; margin: 18px 0; }
</style>
