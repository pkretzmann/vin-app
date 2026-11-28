<script lang="ts">
  import { api } from '../lib/api';
  import { loadUsers, users } from '../lib/users.svelte';
  import ErrorBox from '../components/ErrorBox.svelte';

  let list = $state<{ email: string; name: string }[]>([]);
  let saved = $state('');
  let error = $state<unknown>(null);

  api
    .users()
    .then((r) => (list = r.users.map((u) => ({ email: u.email, name: u.name ?? '' }))))
    .catch((e) => (error = e));

  async function save(u: { email: string; name: string }) {
    error = null;
    try {
      await api.setUserName(u.email, u.name);
      await loadUsers();
      saved = u.email;
      setTimeout(() => (saved = ''), 2000);
    } catch (e) {
      error = e;
    }
  }
</script>

<header class="page"><h1>Indstillinger</h1></header>

<section>
  <h3>Navne</h3>
  <p class="muted">Navnet vises ved lagerposter og smagsnoter i stedet for e-mailadressen.</p>
  {#each list as u (u.email)}
    <form class="row" onsubmit={(e) => { e.preventDefault(); save(u); }}>
      <label>
        {u.email}{u.email === users.me ? ' (dig)' : ''}
        <input bind:value={u.name} maxlength="40" placeholder="Visningsnavn" />
      </label>
      <button type="submit">{saved === u.email ? 'Gemt ✓' : 'Gem'}</button>
    </form>
  {/each}
</section>

{#if error}<ErrorBox {error} />{/if}

<section>
  <h3>Hjælp</h3>
  <p><a href="/manual.html" target="_blank" rel="noopener">📖 Åbn manualen</a> – brugervejledning, installation og teknik.</p>
</section>

<p class="muted small">Logget ind som {users.me ?? '…'}</p>

<style>
  section { margin-top: 8px; }
  section + section { margin-top: 28px; }
  h3 { margin: 0 0 4px; font-size: 1rem; }
  .row button { min-width: 92px; }
  .row { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: end; margin-top: 12px; }
  .small { font-size: 0.8rem; margin-top: 24px; }
</style>
