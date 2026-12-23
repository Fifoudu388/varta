export type ThreatType = 'uav' | 'recon' | 'missile' | 'ballistic' | 'kab' | 'mig31k' | 'unknown';

export interface TrailPoint {
  lat: number;
  lon: number;
  t?: string;
}

/** Une piste suivie (normalisée, quel que soit la source). */
export interface Threat {
  id: string;
  type: ThreatType;
  /** Titre d'origine (souvent en ukrainien), traduit à l'affichage. */
  title?: string;
  /** Courte explication fournie par Neptun (ukrainien/russe), traduite à l'affichage. */
  explanationShort?: string;
  region?: string;
  district?: string;
  locality?: string;
  lat: number;
  lon: number;
  heading: number | null;
  count: number;
  confidenceLevel?: string;
  sourceCount?: number;
  updatedAt: string;
  status?: string;
  trail?: TrailPoint[];
  uncertaintyKm?: number;
  positionQuality?: string;
  lifecycle?: string;
  sea?: boolean;
  /** Horodatage local (ms) de la première fois que l'app a vu cette piste. */
  firstSeenAt?: number;
}

export type AlertLevel = 'red' | 'yellow';

export interface RawAlert {
  id: string;
  type: string;
  slug: string;
  nameUk: string;
  nameEn: string;
  oblastSlug: string | null;
  level: AlertLevel;
  /** Début de l'alerte, en ms (horloge locale). */
  startedAt: number;
}

export interface AlertItem {
  key: string;
  /** Nom lisible : latin si possible, sinon translittéré. */
  name: string;
  level: AlertLevel;
  startedAt: number;
  type: string;
}

/** Alerte agrégée au niveau d'un oblast (ou ville-région). */
export interface OblastAlert {
  iso: string;
  level: AlertLevel;
  startedAt: number;
  /** Moment où l'app a vu cette alerte démarrer (sert de repli pour la durée). */
  detectedAt: number;
  items: AlertItem[];
  redCount: number;
  yellowCount: number;
}

export interface EndedAlert {
  iso: string;
  level: AlertLevel;
  startedAt: number;
  endedAt: number;
  detectedAt: number;
}

export type SourceMode = 'connecting' | 'live' | 'fallback' | 'reconnecting' | 'down' | 'demo';

export interface SourceState {
  mode: SourceMode;
  /** Nom court de la source réellement utilisée (ex. « Neptun · WebSocket »). */
  label: string;
  lastOkAt: number | null;
  lastError?: string;
}

export type JournalKind = 'threat-new' | 'threat-gone' | 'alert-start' | 'alert-end';

export interface JournalEvent {
  id: string;
  at: number;
  kind: JournalKind;
  title: string;
  detail?: string;
  level?: AlertLevel;
  threatType?: ThreatType;
}

export type TabId = 'threats' | 'alerts' | 'explosions' | 'journal';
