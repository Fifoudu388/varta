import { useEffect, useState } from 'react';

/** Horloge locale qui se met à jour à intervalle régulier (durées, « il y a… »). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
