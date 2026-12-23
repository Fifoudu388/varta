/** Petits sons et vibration pour les nouvelles alertes (actifs seulement si l'onglet est ouvert). */

let ctx: AudioContext | null = null;

type AudioCtor = typeof AudioContext;

function getCtx(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
    const Ctor = w.AudioContext || w.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

/** À appeler sur un geste utilisateur (iOS/Safari n'autorisent le son qu'après un geste). */
export function primeAudio(): void {
  const c = getCtx();
  if (c && c.state === 'suspended') void c.resume().catch(() => undefined);
}

function tone(c: AudioContext, freq: number, startAt: number, duration: number, peak: number): void {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.05);
}

/** Carillon discret : deux notes pour une alerte jaune, trois notes plus marquées pour une rouge. */
export function playAlertChime(level: 'red' | 'yellow'): void {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  const t = c.currentTime + 0.03;
  if (level === 'red') {
    tone(c, 987.77, t, 0.34, 0.09); // si
    tone(c, 783.99, t + 0.2, 0.34, 0.085); // sol
    tone(c, 987.77, t + 0.4, 0.5, 0.09); // si
  } else {
    tone(c, 783.99, t, 0.28, 0.055);
    tone(c, 987.77, t + 0.16, 0.36, 0.055);
  }
}

export function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  } catch {
    /* non supporté */
  }
}
