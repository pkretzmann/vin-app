import { WINE_TYPES, type WineType } from '../../shared/types';

const kr = new Intl.NumberFormat('da-DK', { style: 'currency', currency: 'DKK', maximumFractionDigits: 0 });
export const money = (n: number | null | undefined) => (n === null || n === undefined ? '–' : kr.format(n));

export const typeLabel = (t: WineType) => WINE_TYPES.find((x) => x.value === t)?.label ?? t;

export const vintage = (v: number | null) => (v ? String(v) : 'NV');

/** Årgang, ellers aldersangivelse (fx "20 år"), ellers NV */
export const ageOrVintage = (w: { vintage: number | null; age_years?: number | null }) =>
  w.vintage ? String(w.vintage) : w.age_years ? `${w.age_years} år` : 'NV';

export const date = (iso: string) =>
  new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('da-DK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export const today = () => new Date().toISOString().slice(0, 10);

export const userName = (email: string) => {
  const n = email.split('@')[0];
  return n.charAt(0).toUpperCase() + n.slice(1);
};

/** Status for drikkevindue */
export function drinkWindow(from: number | null, to: number | null): { label: string; tone: 'early' | 'ready' | 'now' | 'late' | 'none' } {
  const y = new Date().getFullYear();
  if (!from && !to) return { label: 'Intet vindue', tone: 'none' };
  const span = `${from ?? '?'}–${to ?? '?'}`;
  if (to && to < y) return { label: `Over vinduet (${span})`, tone: 'late' };
  if (to && to <= y + 1) return { label: `Drik nu (${span})`, tone: 'now' };
  if (from && from > y) return { label: `Gem (${span})`, tone: 'early' };
  return { label: `Klar (${span})`, tone: 'ready' };
}

/** rating 1..10 → stjerner som tekst, fx 7 → "3,5" */
export const stars = (r: number | null) => (r ? (r / 2).toLocaleString('da-DK', { maximumFractionDigits: 1 }) : '–');
