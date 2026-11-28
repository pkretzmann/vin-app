<script lang="ts">
  import type { Stats } from '../../shared/types';
  import { api } from '../lib/api';
  import { money, typeLabel } from '../lib/format';

  let s = $state<Stats | null>(null);
  let error = $state('');
  api.stats().then((r) => (s = r)).catch((e) => (error = e.message));

  const maxOf = (rows: { bottles: number }[]) => Math.max(1, ...rows.map((r) => r.bottles));
  const monthLabel = (m: string) =>
    new Date(m + '-01T12:00:00').toLocaleDateString('da-DK', { month: 'short' });
</script>

<header class="page"><h1>Statistik</h1><a class="gear" href="#/indstillinger">⚙︎ Indstillinger</a></header>
{#if error}<p class="error">{error}</p>{/if}

{#if s}
  <div class="kpis">
    <div><strong>{s.bottles}</strong><small>flasker</small></div>
    <div><strong>{s.wines}</strong><small>vine</small></div>
    <div><strong>{money(s.fifo_value)}</strong><small>kostværdi (FIFO)</small></div>
    <div>
      <strong>{money(s.market_value)}</strong>
      <small>markedsværdi · {s.market_value_coverage} af {s.bottles} fl. har pris</small>
    </div>
    <div><strong>{s.drink_now}</strong><small><a href="#/drik">skal drikkes snart</a></small></div>
  </div>

  <section>
    <h3>Forbrug pr. år</h3>
    <table>
      <thead><tr><th>År</th><th class="r">Flasker</th><th class="r">Kostpris</th></tr></thead>
      <tbody>
        {#each s.consumed_by_year as y}
          <tr><td>{y.year}</td><td class="r">{y.bottles}</td><td class="r">{money(y.cost)}</td></tr>
        {:else}
          <tr><td colspan="3" class="muted">Ingen flasker drukket endnu</td></tr>
        {/each}
      </tbody>
    </table>
  </section>

  {#if s.consumed_by_month.length}
    <section>
      <h3>Seneste 12 måneder</h3>
      <div class="cols">
        {#each s.consumed_by_month as m}
          {@const max = maxOf(s.consumed_by_month)}
          <div class="col">
            <span class="v">{m.bottles}</span>
            <div class="bar" style:height="{(m.bottles / max) * 100}px"></div>
            <span class="l">{monthLabel(m.month)}</span>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <section>
    <h3>Lager pr. type</h3>
    {#each s.by_type as t}
      <div class="hbar">
        <span>{typeLabel(t.type)}</span>
        <div class="track"><div class="fill type-{t.type}" style:width="{(t.bottles / maxOf(s.by_type)) * 100}%"></div></div>
        <span class="n">{t.bottles}</span>
      </div>
    {/each}
  </section>

  <section>
    <h3>Lager pr. land</h3>
    {#each s.by_country as c}
      <div class="hbar">
        <span>{c.country}</span>
        <div class="track"><div class="fill" style:width="{(c.bottles / maxOf(s.by_country)) * 100}%"></div></div>
        <span class="n">{c.bottles}</span>
      </div>
    {/each}
  </section>
{/if}

<style>
  .gear { font-size: 0.9rem; text-decoration: none; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .kpis div { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; }
  .kpis strong { font-size: 1.25rem; }
  .kpis small { color: var(--muted); font-size: 0.75rem; }
  section { margin-top: 24px; }
  h3 { margin: 0 0 10px; font-size: 1rem; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 6px 4px; border-bottom: 1px solid var(--line); text-align: left; }
  .r { text-align: right; }
  .cols { display: flex; align-items: flex-end; gap: 6px; height: 140px; }
  .col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; }
  .bar { width: 100%; max-width: 28px; background: var(--wine); border-radius: 4px 4px 0 0; min-height: 2px; }
  .v, .l { font-size: 0.7rem; color: var(--muted); }
  .hbar { display: grid; grid-template-columns: 100px 1fr 36px; gap: 8px; align-items: center; margin-bottom: 6px; font-size: 0.9rem; }
  .track { background: var(--tint); border-radius: 6px; height: 12px; overflow: hidden; }
  .fill { height: 100%; border-radius: 6px; }
  .fill:not([class*="type-"]) { background: var(--wine); }
  .n { text-align: right; color: var(--muted); }
</style>
