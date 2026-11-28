<script lang="ts">
  import { api, ApiError } from '../lib/api';
  import ErrorBox from '../components/ErrorBox.svelte';
  import { resizeImage } from '../lib/image';
  import { go } from '../lib/router.svelte';
  import { scanState } from '../lib/scanStore.svelte';
  import { ageOrVintage, vintage } from '../lib/format';

  let input: HTMLInputElement;
  let busy = $state(false);
  let error = $state<unknown>(null);

  async function onFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    error = null;
    busy = true;
    scanState.result = null;
    scanState.photoKey = null;
    try {
      const dataUrl = await resizeImage(file);
      scanState.preview = dataUrl;
      scanState.result = await api.scan(dataUrl);
      scanState.photoKey = scanState.result.photo_key;
    } catch (err) {
      error = err;
      if (err instanceof ApiError && err.photo_key) scanState.photoKey = err.photo_key;
    } finally {
      busy = false;
      input.value = '';
    }
  }

  async function rescan(provider: 'claude' | 'workers-ai') {
    const key = scanState.result?.photo_key;
    if (!key) return;
    error = null;
    busy = true;
    try {
      scanState.result = await api.rescan(key, provider);
    } catch (err) {
      error = err;
    } finally {
      busy = false;
    }
  }

  const r = $derived(scanState.result);
  const providerLabel = { 'workers-ai': 'Gemma (gratis)', claude: 'Claude' };
  const conf = { low: 'Usikker', medium: 'Nogenlunde sikker', high: 'Sikker' };
</script>

<header class="page"><h1>Scan flaske</h1></header>

<input bind:this={input} type="file" accept="image/*" capture="environment" hidden onchange={onFile} />

{#if !scanState.preview || (!busy && !r)}
  <button class="primary big" onclick={() => input.click()} disabled={busy}>📷 Tag billede af etiketten</button>
  <p class="muted center">Hold telefonen så forsiden af etiketten fylder det meste af billedet.</p>
{/if}

{#if scanState.preview}
  <img class="preview" src={scanState.preview} alt="Etiket" />
{/if}

{#if busy}
  <p class="center"><span class="spinner"></span> Genkender vinen…</p>
{/if}

{#if error && !busy}
  <ErrorBox {error}>
    <div class="actions">
      <button class="primary" onclick={() => go('#/ny')}>Udfyld selv</button>
      <button onclick={() => input.click()}>Prøv igen</button>
    </div>
  </ErrorBox>
{/if}

{#if r && !busy}
  <section class="result">
    <div class="muted small">{conf[r.fields.confidence]} · genkendt med {providerLabel[r.provider]}</div>
    <h2>{r.fields.producer || 'Ukendt producent'}</h2>
    <p>{r.fields.name} · {ageOrVintage(r.fields)}{r.fields.style ? ` · ${r.fields.style}` : ''}</p>
    {#if r.fields.notes}<p class="muted small">{r.fields.notes}</p>{/if}
  </section>

  {#if r.matches.length}
    <h3>Findes allerede på lageret?</h3>
    <div class="matches">
      {#each r.matches as m}
        <a class="match" href="#/vin/{m.id}?handling=koeb">
          <span><strong>{m.producer}</strong> – {m.name} {vintage(m.vintage)}</span>
          <span class="muted">{m.on_hand} stk · tilføj flere →</span>
        </a>
      {/each}
    </div>
  {/if}

  <div class="actions">
    <button class="primary" onclick={() => go('#/ny')}>Opret som ny vin</button>
    <button onclick={() => input.click()}>Tag nyt billede</button>
  </div>
  {#if r.provider === 'workers-ai' && r.available.claude}
    <button class="link" onclick={() => rescan('claude')}>Forkert? Genkend igen med Claude</button>
  {:else if r.provider === 'claude' && r.available['workers-ai']}
    <button class="link" onclick={() => rescan('workers-ai')}>Genkend igen med Gemma (gratis)</button>
  {/if}
{/if}

<style>
  .big { width: 100%; padding: 22px; font-size: 1.1rem; margin: 20px 0 8px; }
  .center { text-align: center; }
  .small { font-size: 0.85rem; }
  .preview { width: 100%; max-height: 45dvh; object-fit: contain; border-radius: 14px; background: var(--tint); margin: 8px 0; }
  .result h2 { margin: 4px 0 0; }
  .result p { margin: 4px 0; }
  .matches { display: grid; gap: 8px; }
  .match { display: flex; flex-direction: column; gap: 2px; padding: 12px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); color: inherit; text-decoration: none; }
  .actions { display: flex; gap: 10px; margin-top: 18px; flex-wrap: wrap; }
  .actions button { flex: 1; }
  .link { background: none; border: 0; color: var(--wine); text-decoration: underline; padding: 12px 0; width: 100%; }
</style>
