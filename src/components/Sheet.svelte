<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
</script>

<div class="backdrop" onclick={onclose} role="presentation"></div>
<div class="sheet" role="dialog" aria-label={title}>
  <header>
    <h2>{title}</h2>
    <button class="ghost" onclick={onclose} aria-label="Luk">✕</button>
  </header>
  {@render children()}
</div>

<style>
  .backdrop { position: fixed; inset: 0; background: rgb(0 0 0 / 0.4); z-index: 20; }
  .sheet {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 21;
    max-width: 560px; margin: 0 auto; max-height: 90dvh; overflow-y: auto;
    background: var(--bg); border-radius: 18px 18px 0 0;
    padding: 16px 18px calc(18px + env(safe-area-inset-bottom));
    box-shadow: 0 -8px 30px rgb(0 0 0 / 0.2);
  }
  header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  h2 { margin: 0; font-size: 1.15rem; }
  @media (min-width: 768px) {
    .sheet { bottom: auto; top: 10dvh; border-radius: 18px; }
  }
</style>
