<script lang="ts">
  // value: 1..10 (halve stjerner), null = ingen rating
  let { value = $bindable(null), readonly = false, size = 28 }: {
    value?: number | null;
    readonly?: boolean;
    size?: number;
  } = $props();

  function pick(star: number, e: MouseEvent) {
    if (readonly) return;
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const half = e.clientX - r.left < r.width / 2;
    const v = star * 2 - (half ? 1 : 0);
    value = value === v ? null : v; // tryk igen = nulstil
  }

  const fill = (star: number) => {
    const v = value ?? 0;
    if (v >= star * 2) return 'full';
    if (v === star * 2 - 1) return 'half';
    return 'empty';
  };
</script>

<div class="stars" class:readonly role={readonly ? 'img' : 'group'} aria-label={value ? `${value / 2} stjerner` : 'Ingen rating'}>
  {#each [1, 2, 3, 4, 5] as s}
    <button type="button" disabled={readonly} onclick={(e) => pick(s, e)} style:font-size="{size}px" aria-label="{s} stjerner">
      <span class="star {fill(s)}">★</span>
    </button>
  {/each}
</div>

<style>
  .stars { display: inline-flex; gap: 2px; }
  button { background: none; border: 0; padding: 0 1px; line-height: 1; cursor: pointer; }
  button:disabled { cursor: default; }
  .star { position: relative; display: inline-block; color: var(--line); }
  .star.full { color: var(--gold); }
  .star.half {
    background: linear-gradient(90deg, var(--gold) 50%, var(--line) 50%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
</style>
