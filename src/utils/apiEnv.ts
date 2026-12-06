export function hasBackendSyncServer(): boolean {
  if (typeof window === 'undefined') return false;
  const { protocol, hostname } = window.location;
  if (protocol === 'file:') return false;
  const host = hostname.toLowerCase();
  if (host === 'github.io' || host.endsWith('.github.io')) return false;
  return true;
}
