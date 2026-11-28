import type {
  ConsumeInput,
  PurchaseInput,
  ScanResult,
  Stats,
  WineDetail,
  WineFields,
  WineListItem,
} from '../../shared/types';
import { conn } from './online.svelte';

/** Fejl fra API'et med dansk besked, råd og tekniske detaljer */
export class ApiError extends Error {
  constructor(
    message: string,
    public hint?: string,
    public details?: string,
    public photo_key?: string,
  ) {
    super(message);
  }
}

/** Genindlæs (så Access kan vise login) – højst én gang pr. 30 sek. for at undgå loop */
function reloadOnce() {
  if (!navigator.onLine) return;
  const last = Number(sessionStorage.getItem('reloadAt') ?? 0);
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem('reloadAt', String(Date.now()));
  location.reload();
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (method !== 'GET' && !navigator.onLine)
    throw new ApiError('Du er offline', 'Scanning og ændringer kræver netforbindelse. Prøv igen, når du er på nettet.');
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    // Typisk: offline, eller udløbet Access-session (redirect til login blokeres af CORS)
    reloadOnce();
    throw new ApiError('Ingen forbindelse', 'Tjek at telefonen er på nettet, og prøv igen.');
  }
  if (method === 'GET') conn.fromCache = res.headers.get('x-from-cache') === '1';
  // Udløbet Cloudflare Access-session giver redirect til login-siden
  if (res.redirected || res.status === 401 || res.status === 403) {
    reloadOnce();
    throw new ApiError('Login udløbet', 'Luk appen og åbn den igen for at logge ind.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data as { error?: string; hint?: string; details?: string; photo_key?: string };
    throw new ApiError(d.error ?? `Fejl ${res.status}`, d.hint, d.details, d.photo_key);
  }
  return data as T;
}

export type NewWine = WineFields & { photo_key?: string | null; market_price?: number | null };

export const api = {
  me: () => req<{ user: string }>('GET', '/me'),
  wines: (params: { q?: string; type?: string; style?: string; filter?: 'instock' | 'drinknow' | 'all' }) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    return req<WineListItem[]>('GET', `/wines?${qs}`);
  },
  wine: (id: string) => req<WineDetail>('GET', `/wines/${id}`),
  createWine: (wine: NewWine, purchase?: PurchaseInput) => req<{ id: string }>('POST', '/wines', { wine, purchase }),
  updateWine: (id: string, patch: Partial<NewWine>) => req<{ ok: true }>('PUT', `/wines/${id}`, patch),
  deleteWine: (id: string) => req<{ ok: true }>('DELETE', `/wines/${id}`),
  purchase: (id: string, p: PurchaseInput) => req<{ ok: true }>('POST', `/wines/${id}/purchase`, p),
  consume: (id: string, c: ConsumeInput & { placement?: string | null }) =>
    req<{ ok: true; cost: number }>('POST', `/wines/${id}/consume`, c),
  scan: (image: string) => req<ScanResult>('POST', '/scan', { image }),
  rescan: (photo_key: string, provider: 'claude' | 'workers-ai') =>
    req<ScanResult>('POST', '/scan', { photo_key, provider }),
  stats: () => req<Stats>('GET', '/stats'),
  users: () => req<{ me: string; users: { email: string; name: string | null }[] }>('GET', '/users'),
  setUserName: (email: string, name: string) => req<{ ok: true }>('PUT', '/users', { email, name }),
  lookups: () => req<{ placements: string[]; stores: string[] }>('GET', '/placements'),
  photoUrl: (key: string | null) => (key ? `/api/photo/${key}` : null),
};
