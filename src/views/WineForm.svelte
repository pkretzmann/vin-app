<script lang="ts">
  import { untrack } from 'svelte';
  import { STYLES, WINE_TYPES, type PurchaseInput, type WineFields } from '../../shared/types';
  import { api, type NewWine } from '../lib/api';
  import { today } from '../lib/format';
  import { go } from '../lib/router.svelte';
  import { scanState } from '../lib/scanStore.svelte';
  import PurchaseFields from '../components/PurchaseFields.svelte';

  // id = rediger eksisterende; uden id = ny vin (evt. forudfyldt fra scanning)
  let { id }: { id?: string } = $props();
  // Formularen genmonteres via {#key r} i App.svelte, så id læses kun én gang ved oprettelse
  const wineId = untrack(() => id);

  const empty: WineFields = {
    producer: '', name: '', vintage: null, type: 'red', style: null, age_years: null, bottled_year: null,
    country: null, region: null,
    appellation: null, grapes: null, drink_from: null, drink_to: null, notes: null,
  };

  const scanned = !wineId ? scanState.result : null;
  let wine = $state<NewWine>(
    scanned
      ? (({ confidence: _c, ...f }) => ({ ...f, photo_key: scanned.photo_key, market_price: null }))(scanned.fields)
      : { ...empty, market_price: null, photo_key: !wineId ? scanState.photoKey : null },
  );
  let purchase = $state<PurchaseInput>({ quantity: 1, unit_cost: null, entry_date: today(), store: null, placement: null });
  let addPurchase = $state(true);
  let busy = $state(false);
  let error = $state('');
  let loaded = $state(!wineId);

  if (wineId) {
    api.wine(wineId).then(({ wine: w }) => {
      wine = {
        producer: w.producer, name: w.name, vintage: w.vintage, type: w.type, style: w.style,
        age_years: w.age_years, bottled_year: w.bottled_year, country: w.country,
        region: w.region, appellation: w.appellation, grapes: w.grapes, drink_from: w.drink_from,
        drink_to: w.drink_to, notes: w.notes, market_price: w.market_price, photo_key: w.photo_key,
      };
      loaded = true;
    });
  }

  const styleOptions = $derived(STYLES[wine.type] ?? []);
  const showAge = $derived(wine.type === 'fortified' || !!wine.age_years || !!wine.bottled_year);

  async function save(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = '';
    try {
      if (wineId) {
        await api.updateWine(wineId, $state.snapshot(wine));
        go(`#/vin/${wineId}`);
      } else {
        const res = await api.createWine($state.snapshot(wine), addPurchase ? $state.snapshot(purchase) : undefined);
        scanState.result = null;
        scanState.preview = null;
        scanState.photoKey = null;
        go(`#/vin/${res.id}`);
      }
    } catch (err) {
      error = (err as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

<header class="page"><h1>{id ? 'Rediger vin' : 'Ny vin'}</h1></header>

{#if scanned}
  <p class="notice">Udfyldt fra scanning – tjek især årgang og drikkevindue.</p>
{/if}

{#if loaded}
  <form onsubmit={save}>
    {#if scanState.preview && !id}
      <img class="preview" src={scanState.preview} alt="" />
    {/if}

    <fieldset>
      <label>Producent <input bind:value={wine.producer} required /></label>
      <label>Navn / cuvée <input bind:value={wine.name} required /></label>
      <div class="grid">
        <label>Årgang
          <input type="number" inputmode="numeric" min="1800" max="2100" bind:value={wine.vintage} placeholder="NV" />
        </label>
        <label>Type
          <select bind:value={wine.type}>
            {#each WINE_TYPES as t}<option value={t.value}>{t.label}</option>{/each}
          </select>
        </label>
        <label class="wide">Stil
          <input list="styles" bind:value={wine.style}
            placeholder={styleOptions.length ? `Fx ${styleOptions.slice(0, 3).join(', ')}` : 'Valgfri'} />
        </label>
        {#if showAge}
          <label>Alder (år)
            <input type="number" inputmode="numeric" min="1" max="200" bind:value={wine.age_years} placeholder="Fx 20" />
          </label>
          <label>Aftappet (år)
            <input type="number" inputmode="numeric" min="1800" max="2100" bind:value={wine.bottled_year} />
          </label>
        {/if}
        <label>Land <input bind:value={wine.country} /></label>
        <label>Region <input bind:value={wine.region} /></label>
      </div>
      <label>Appellation <input bind:value={wine.appellation} /></label>
      <label>Druer <input bind:value={wine.grapes} placeholder="Fx Nebbiolo" /></label>
      <div class="grid">
        <label>Drik fra (år) <input type="number" inputmode="numeric" bind:value={wine.drink_from} /></label>
        <label>Drik senest (år) <input type="number" inputmode="numeric" bind:value={wine.drink_to} /></label>
      </div>
      <label>Markedsværdi pr. flaske (kr.)
        <input type="number" inputmode="decimal" min="0" step="0.01" bind:value={wine.market_price} />
      </label>
      <label>Noter <textarea rows="3" bind:value={wine.notes}></textarea></label>
    </fieldset>
    <datalist id="styles">{#each styleOptions as s}<option value={s}></option>{/each}</datalist>

    {#if !id}
      <fieldset>
        <label class="toggle"><input type="checkbox" bind:checked={addPurchase} /> Læg flasker på lager nu</label>
        {#if addPurchase}<PurchaseFields bind:value={purchase} />{/if}
      </fieldset>
    {/if}

    {#if error}<p class="error">{error}</p>{/if}

    <div class="actions">
      <button type="button" onclick={() => history.back()}>Annullér</button>
      <button class="primary" type="submit" disabled={busy}>{busy ? 'Gemmer…' : 'Gem'}</button>
    </div>
  </form>
{/if}

<style>
  form { display: grid; gap: 14px; }
  fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: 10px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .wide { grid-column: 1 / -1; }
  .preview { width: 100%; max-height: 30dvh; object-fit: contain; border-radius: 12px; background: var(--tint); }
  .toggle { flex-direction: row; display: flex; gap: 8px; align-items: center; }
  .actions {
    display: flex; gap: 10px; position: sticky; bottom: calc(64px + env(safe-area-inset-bottom));
    background: var(--bg); padding: 10px 0; margin: 0 -2px; box-shadow: 0 -8px 12px -8px rgb(0 0 0 / 0.12);
  }
  .actions button { flex: 1; }
</style>
