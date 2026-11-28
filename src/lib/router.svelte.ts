// Minimal hash-router (virker uden server-konfiguration og i hjemmeskærms-PWA)

export type Route =
  | { name: 'stock' }
  | { name: 'drinknow' }
  | { name: 'scan' }
  | { name: 'new' }
  | { name: 'stats' }
  | { name: 'settings' }
  | { name: 'wine'; id: string; action?: string }
  | { name: 'edit'; id: string };

function parse(hash: string): Route {
  const [path, query] = hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const qs = new URLSearchParams(query ?? '');
  switch (parts[0]) {
    case 'drik':
      return { name: 'drinknow' };
    case 'scan':
      return { name: 'scan' };
    case 'ny':
      return { name: 'new' };
    case 'statistik':
      return { name: 'stats' };
    case 'indstillinger':
      return { name: 'settings' };
    case 'vin':
      if (parts[1] && parts[2] === 'rediger') return { name: 'edit', id: parts[1] };
      if (parts[1]) return { name: 'wine', id: parts[1], action: qs.get('handling') ?? undefined };
  }
  return { name: 'stock' };
}

export const router = $state({ route: parse(location.hash) });

window.addEventListener('hashchange', () => {
  router.route = parse(location.hash);
  window.scrollTo(0, 0);
});

export const go = (hash: string) => {
  location.hash = hash;
};
