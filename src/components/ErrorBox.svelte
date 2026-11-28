<script lang="ts">
  import { ApiError } from '../lib/api';
  import type { Snippet } from 'svelte';

  // Viser en fejl forståeligt: overskrift, hvad man gør, og tekniske detaljer skjult bag et tryk
  let { error, children }: { error: unknown; children?: Snippet } = $props();

  const e = $derived(error instanceof ApiError ? error : null);
  const message = $derived(e?.message ?? (error instanceof Error ? error.message : String(error)));
  let open = $state(false);
  let copied = $state(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${message}\n${e?.details ?? ''}`);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      /* ignorer */
    }
  }
</script>

<div class="errorbox" role="alert">
  <strong>⚠️ {message}</strong>
  {#if e?.hint}<p>{e.hint}</p>{/if}
  {@render children?.()}
  {#if e?.details}
    <button class="details-toggle" onclick={() => (open = !open)}>
      {open ? 'Skjul' : 'Vis'} tekniske detaljer
    </button>
    {#if open}
      <pre>{e.details}</pre>
      <button class="details-toggle" onclick={copy}>{copied ? 'Kopieret ✓' : 'Kopiér detaljer'}</button>
    {/if}
  {/if}
</div>

<style>
  .errorbox {
    background: color-mix(in srgb, var(--bad) 10%, var(--card));
    border: 1px solid color-mix(in srgb, var(--bad) 35%, transparent);
    border-radius: 12px; padding: 14px; margin: 12px 0;
  }
  strong { color: var(--bad); display: block; font-size: 1.02rem; }
  p { margin: 8px 0 0; line-height: 1.45; }
  .details-toggle { background: none; border: 0; padding: 10px 0 0; color: var(--muted); font-size: 0.85rem; text-decoration: underline; }
  pre {
    white-space: pre-wrap; word-break: break-word; font-size: 0.75rem; color: var(--muted);
    background: var(--tint); padding: 8px; border-radius: 8px; margin: 8px 0 0;
  }
</style>
