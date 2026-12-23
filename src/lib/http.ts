/** Requête JSON avec délai maximal et annulation ; messages d'erreur courts et lisibles. */
export async function fetchJson<T>(url: string, timeoutMs = 8000, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, timeoutMs);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: 'no-store',
      mode: 'cors',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
    if (timedOut) throw new Error('délai dépassé');
    const msg = (e as Error)?.message || 'erreur réseau';
    throw new Error(msg === 'Failed to fetch' || msg === 'Load failed' ? 'source injoignable' : msg);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function isAbort(e: unknown): boolean {
  return (e as { name?: string })?.name === 'AbortError';
}
