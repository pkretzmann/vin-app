import { api } from './api';

// Visningsnavne pr. e-mail. Indlæses ved opstart; userName() er reaktiv i templates.
export const users = $state<{ me: string | null; names: Record<string, string> }>({ me: null, names: {} });

export async function loadUsers() {
  try {
    const r = await api.users();
    users.me = r.me;
    users.names = Object.fromEntries(r.users.filter((u) => u.name).map((u) => [u.email, u.name!]));
  } catch {
    /* offline e.l. – falder tilbage til navn fra e-mail */
  }
}

/** Visningsnavn, ellers første del af e-mailen med stort begyndelsesbogstav */
export function userName(email: string) {
  const n = users.names[email];
  if (n) return n;
  const local = email.split('@')[0];
  return local.charAt(0).toUpperCase() + local.slice(1);
}
