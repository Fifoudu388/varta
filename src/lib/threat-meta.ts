import type { ThreatType } from '../types';

export interface ThreatMeta {
  label: string;
  labelOne: string;
  color: string;
}

/** Couleurs et libellés français par type de menace. */
export const THREAT_META: Record<ThreatType, ThreatMeta> = {
  uav: { label: 'Drones', labelOne: 'Drone', color: '#ffd166' },
  missile: { label: 'Missiles de croisière', labelOne: 'Missile de croisière', color: '#ff6b6b' },
  ballistic: { label: 'Missiles balistiques', labelOne: 'Missile balistique', color: '#c084fc' },
  kab: { label: 'Bombes guidées', labelOne: 'Bombe guidée', color: '#fb923c' },
  recon: { label: 'Reconnaissance', labelOne: 'Drone de reconnaissance', color: '#67e8f9' },
  mig31k: { label: 'MiG-31K', labelOne: 'MiG-31K', color: '#f472b6' },
  unknown: { label: 'Non identifiés', labelOne: 'Objet non identifié', color: '#94a3b8' },
};

/** Ordre d'affichage : du plus urgent au moins urgent. */
export const THREAT_ORDER: ThreatType[] = ['ballistic', 'missile', 'mig31k', 'kab', 'uav', 'recon', 'unknown'];

/** Légende de la carte (ordre compact). */
export const LEGEND_TYPES: ThreatType[] = ['uav', 'missile', 'ballistic', 'kab', 'recon', 'mig31k'];

export function threatLabel(type: ThreatType, count: number): string {
  const meta = THREAT_META[type];
  const name = count > 1 ? meta.label : meta.labelOne;
  return count > 1 ? `${count} × ${name}` : name;
}

/** Vitesse indicative (km/h) pour le mode démo. */
export const DEMO_SPEED_KMH: Record<ThreatType, number> = {
  uav: 170,
  missile: 780,
  ballistic: 2400,
  kab: 60,
  recon: 130,
  mig31k: 900,
  unknown: 150,
};

/** Durée de vie indicative (s) d'une piste en mode démo. */
export const DEMO_LIFETIME_S: Record<ThreatType, [number, number]> = {
  uav: [300, 900],
  missile: [120, 300],
  ballistic: [40, 90],
  kab: [60, 180],
  recon: [240, 600],
  mig31k: [180, 420],
  unknown: [180, 420],
};
