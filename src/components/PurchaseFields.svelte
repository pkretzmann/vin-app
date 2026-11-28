<script lang="ts">
  import type { PurchaseInput } from '../../shared/types';
  import { api } from '../lib/api';

  let { value = $bindable() }: { value: PurchaseInput } = $props();

  let lookups = $state<{ placements: string[]; stores: string[] }>({ placements: [], stores: [] });
  api.lookups().then((l) => (lookups = l)).catch(() => {});
</script>

<div class="grid">
  <label>Antal flasker
    <input type="number" inputmode="numeric" min="1" bind:value={value.quantity} required />
  </label>
  <label>Pris pr. flaske (kr.)
    <input type="number" inputmode="decimal" min="0" step="0.01" bind:value={value.unit_cost} />
  </label>
  <label>Købsdato
    <input type="date" bind:value={value.entry_date} />
  </label>
  <label>Købt hos
    <input list="stores" bind:value={value.store} placeholder="Fx Supervin" />
  </label>
  <label class="wide">Placering
    <input list="placements" bind:value={value.placement} placeholder="Fx Reol A / Hylde 3" />
  </label>
</div>
<datalist id="stores">{#each lookups.stores as s}<option value={s}></option>{/each}</datalist>
<datalist id="placements">{#each lookups.placements as p}<option value={p}></option>{/each}</datalist>

<style>
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .wide { grid-column: 1 / -1; }
</style>
