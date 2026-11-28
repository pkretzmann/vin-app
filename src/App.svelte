<script lang="ts">
  import { router } from './lib/router.svelte';
  import StockList from './views/StockList.svelte';
  import Scan from './views/Scan.svelte';
  import WineForm from './views/WineForm.svelte';
  import WineDetail from './views/WineDetail.svelte';
  import Stats from './views/Stats.svelte';
  import Settings from './views/Settings.svelte';
  import { loadUsers } from './lib/users.svelte';

  loadUsers();
  import { conn } from './lib/online.svelte';

  const r = $derived(router.route);
  const tab = $derived(
    r.name === 'drinknow' ? 'drik' : r.name === 'scan' || r.name === 'new' ? 'scan' : r.name === 'stats' || r.name === 'settings' ? 'stats' : 'lager',
  );
</script>

{#if !conn.online || conn.fromCache}
  <div class="offline">Offline – viser senest hentede data. Scan og ændringer kræver net.</div>
{/if}

<main>
  {#key r}
    {#if r.name === 'stock'}<StockList mode="instock" />
    {:else if r.name === 'drinknow'}<StockList mode="drinknow" />
    {:else if r.name === 'scan'}<Scan />
    {:else if r.name === 'new'}<WineForm />
    {:else if r.name === 'edit'}<WineForm id={r.id} />
    {:else if r.name === 'wine'}<WineDetail id={r.id} action={r.action} />
    {:else if r.name === 'stats'}<Stats />
    {:else if r.name === 'settings'}<Settings />
    {/if}
  {/key}
</main>

<nav class="tabs">
  <a href="#/" class:active={tab === 'lager'}><span>🍾</span>Lager</a>
  <a href="#/drik" class:active={tab === 'drik'}><span>⏳</span>Drik nu</a>
  <a href="#/scan" class="scan" class:active={tab === 'scan'}><span>📷</span>Scan</a>
  <a href="#/statistik" class:active={tab === 'stats'}><span>📊</span>Statistik</a>
</nav>
