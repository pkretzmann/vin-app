// Offline-status: browserens online-flag + om seneste API-svar kom fra service worker-cachen
export const conn = $state({ online: navigator.onLine, fromCache: false });

window.addEventListener('online', () => (conn.online = true));
window.addEventListener('offline', () => (conn.online = false));
