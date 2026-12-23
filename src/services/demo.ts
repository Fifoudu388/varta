import type { RawAlert, SourceState, Threat, ThreatType } from '../types';
import type { RawMessage } from '../lib/events';
import { DEMO_LIFETIME_S, DEMO_SPEED_KMH } from '../lib/threat-meta';
import { oblastByIdIso } from '../lib/alerts';
import { OBLASTS } from '../data/oblasts';

/**
 * Mode démo : aucune requête réseau. Les pistes se déplacent, apparaissent et
 * disparaissent ; les alertes commencent, s'escaladent et se lèvent.
 */

interface DemoCity {
  name: string;
  lat: number;
  lon: number;
  iso: string;
}

const CITIES: DemoCity[] = [
  { name: 'Kharkiv', lat: 49.99, lon: 36.23, iso: 'UA-63' },
  { name: 'Poltava', lat: 49.59, lon: 34.55, iso: 'UA-53' },
  { name: 'Sumy', lat: 50.91, lon: 34.8, iso: 'UA-59' },
  { name: 'Chernihiv', lat: 51.49, lon: 31.29, iso: 'UA-74' },
  { name: 'Kyiv', lat: 50.45, lon: 30.52, iso: 'UA-30' },
  { name: 'Bila Tserkva', lat: 49.79, lon: 30.11, iso: 'UA-32' },
  { name: 'Brovary', lat: 50.51, lon: 30.79, iso: 'UA-32' },
  { name: 'Zhytomyr', lat: 50.25, lon: 28.66, iso: 'UA-18' },
  { name: 'Vinnytsia', lat: 49.23, lon: 28.47, iso: 'UA-05' },
  { name: 'Cherkasy', lat: 49.44, lon: 32.06, iso: 'UA-71' },
  { name: 'Kropyvnytskyi', lat: 48.51, lon: 32.26, iso: 'UA-35' },
  { name: 'Kryvyi Rih', lat: 47.91, lon: 33.39, iso: 'UA-12' },
  { name: 'Dnipro', lat: 48.46, lon: 35.04, iso: 'UA-12' },
  { name: 'Pavlohrad', lat: 48.53, lon: 35.87, iso: 'UA-12' },
  { name: 'Zaporizhzhia', lat: 47.84, lon: 35.14, iso: 'UA-23' },
  { name: 'Melitopol', lat: 46.85, lon: 35.37, iso: 'UA-23' },
  { name: 'Berdyansk', lat: 46.76, lon: 36.79, iso: 'UA-23' },
  { name: 'Donetsk', lat: 48.02, lon: 37.8, iso: 'UA-14' },
  { name: 'Kramatorsk', lat: 48.72, lon: 37.56, iso: 'UA-14' },
  { name: 'Luhansk', lat: 48.57, lon: 39.31, iso: 'UA-09' },
  { name: 'Kherson', lat: 46.64, lon: 32.61, iso: 'UA-65' },
  { name: 'Mykolaiv', lat: 46.97, lon: 31.99, iso: 'UA-48' },
  { name: 'Odesa', lat: 46.48, lon: 30.73, iso: 'UA-51' },
  { name: 'Ochakiv', lat: 46.61, lon: 31.54, iso: 'UA-48' },
  { name: 'Lviv', lat: 49.84, lon: 24.03, iso: 'UA-46' },
  { name: 'Lutsk', lat: 50.75, lon: 25.33, iso: 'UA-07' },
  { name: 'Rivne', lat: 50.62, lon: 26.25, iso: 'UA-56' },
  { name: 'Ternopil', lat: 49.55, lon: 25.6, iso: 'UA-61' },
  { name: 'Khmelnytskyi', lat: 49.42, lon: 26.99, iso: 'UA-68' },
  { name: 'Ivano-Frankivsk', lat: 48.92, lon: 24.71, iso: 'UA-26' },
  { name: 'Uzhhorod', lat: 48.62, lon: 22.29, iso: 'UA-21' },
  { name: 'Chernivtsi', lat: 48.29, lon: 25.94, iso: 'UA-77' },
  { name: 'Simferopol', lat: 44.95, lon: 34.1, iso: 'UA-43' },
  { name: 'Sevastopol', lat: 44.62, lon: 33.53, iso: 'UA-40' },
];

/** Code ISO → nom ukrainien de l'oblast (format des pistes Neptun). */
const OBLAST_LOOKUP = new Map<string, string>();
for (const o of OBLASTS) OBLAST_LOOKUP.set(o.iso, o.uk[0]);
const regionUkOf = (iso: string): string => {
  const uk = OBLAST_LOOKUP.get(iso) ?? '';
  // Mise en majuscule initiale, comme dans les données réelles.
  return uk ? uk.charAt(0).toUpperCase() + uk.slice(1) : '';
};
const BY_ISO = new Set(CITIES.map((c) => c.iso));

interface Origin {
  lat: number;
  lon: number;
  heading: number;
  types: ThreatType[];
}

const ORIGINS: Origin[] = [
  { lat: 50.2, lon: 36.6, heading: 255, types: ['uav', 'uav', 'uav', 'kab', 'ballistic'] }, // Belgorod → Kharkiv
  { lat: 48.7, lon: 38.4, heading: 270, types: ['uav', 'uav', 'kab', 'missile'] }, // Donetsk → ouest
  { lat: 47.5, lon: 36.9, heading: 310, types: ['uav', 'uav', 'kab', 'recon'] }, // Sud → Zaporijjia
  { lat: 46.4, lon: 35.2, heading: 315, types: ['uav', 'uav', 'missile'] }, // mer d'Azov → Kherson
  { lat: 51.6, lon: 34.4, heading: 245, types: ['uav', 'uav', 'recon'] }, // Soumy → ouest
  { lat: 51.9, lon: 32.2, heading: 190, types: ['uav', 'uav', 'missile'] }, // Tchernihiv → sud
  { lat: 44.6, lon: 33.9, heading: 350, types: ['mig31k', 'ballistic'] }, // Crimée → nord
  { lat: 44.9, lon: 37.0, heading: 350, types: ['uav', 'uav', 'kab'] }, // mer Noire → nord
];

interface DemoThreat extends Threat {
  bornAt: number;
  ttlMs: number;
  speedKmh: number;
  nextTrailAt: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

function nearestCity(lat: number, lon: number): DemoCity {
  let best = CITIES[0];
  let bestD = Infinity;
  for (const c of CITIES) {
    const d = (c.lat - lat) ** 2 + ((c.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

const DISTRICT_NAMES = ['District nord', 'District sud', 'District est', 'District ouest', 'District central'];
const DEMO_PRIORITY = ['UA-63', 'UA-32', 'UA-51', 'UA-23', 'UA-12', 'UA-30', 'UA-59', 'UA-14', 'UA-48', 'UA-65', 'UA-74', 'UA-53', 'UA-35', 'UA-71', 'UA-18', 'UA-05'];

export interface DemoHandlers {
  onSnapshot(threats: Threat[]): void;
  onUpsert(threat: Threat): void;
  onRemove(id: string): void;
  onAlerts(alerts: RawAlert[]): void;
  onMessages(messages: RawMessage[]): void;
  onStatus(state: SourceState): void;
}

/** Lieux ukrainiens pour les messages simulés « explosions / interceptions ». */
const DEMO_EVENT_PLACES = [
  'Київ',
  'Харків',
  'Одеса',
  'Дніпро',
  'Львів',
  'Запоріжжя',
  'Вінниця',
  'Полтава',
  'Черкаси',
  'Чернігів',
  'Суми',
  'Херсон',
  'Миколаїв',
  'Кривий Ріг',
  'Київщина',
  'Одещина',
  'Вінниччина',
  'Чернігівщина',
  'Харківщина',
  'Дніпропетровщина',
  'Сумщина',
];
const DEMO_EVENT_CHANNELS = ['@demo_radar', '@demo_ppo', '@demo_alert'];
const DEMO_EXPLOSION_TMPL = ['💥 {p}: вибух', '💥 {p}: вибухи', '💥 {p}: сильні вибухи'];
const DEMO_INTERCEPTION_TMPL = ['✈️ {p}: працює ППО', '{p}: збито ворожу ціль', '{p}: робота ППО'];

export class DemoClient {
  private h: DemoHandlers;
  private threats = new Map<string, DemoThreat>();
  private alerts: RawAlert[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private seq = 1;
  private alertSeq = 1;
  private nextSpawnAt = 0;
  private nextAlertChangeAt = 0;
  private lastTickAt = 0;
  private started = false;
  private messages: RawMessage[] = [];
  private nextEventAt = 0;
  private eventSeq = 0;

  constructor(handlers: DemoHandlers) {
    this.h = handlers;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    const now = Date.now();
    this.lastTickAt = now;
    this.h.onStatus({ mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: now });
    this.seedAlerts(now);
    this.seedThreats(now);
    this.h.onAlerts(this.alerts.map((a) => ({ ...a })));
    this.h.onSnapshot([...this.threats.values()].map(publicThreat));
    this.messages = [];
    this.nextSpawnAt = now + 3000;
    this.nextAlertChangeAt = now + rnd(9000, 16000);
    this.nextEventAt = now + rnd(5000, 9000);
    this.seedEvents(now);
    this.h.onMessages(this.messages.slice());
    this.timer = setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    this.started = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.threats.clear();
    this.alerts = [];
    this.messages = [];
  }

  /* ---------- Messages simulés : explosions et interceptions ---------- */

  private makeEventMessage(kind: 'explosion' | 'interception', at: number): RawMessage {
    const templates = kind === 'explosion' ? DEMO_EXPLOSION_TMPL : DEMO_INTERCEPTION_TMPL;
    const place = pick(DEMO_EVENT_PLACES);
    const text = pick(templates).replace('{p}', place);
    const channel = pick(DEMO_EVENT_CHANNELS);
    // Deux dates différentes par message pour que la clé de dédoublonnage reste unique.
    const date = new Date(at + (this.eventSeq++ % 1000)).toISOString();
    return { channel, text, date };
  }

  private seedEvents(now: number): void {
    this.messages.push(this.makeEventMessage('explosion', now - 70_000));
    this.messages.push(this.makeEventMessage('interception', now - 35_000));
  }

  private emitEvent(now: number): void {
    const kind: 'explosion' | 'interception' = Math.random() < 0.6 ? 'explosion' : 'interception';
    this.messages.push(this.makeEventMessage(kind, now));
    if (this.messages.length > 40) this.messages = this.messages.slice(-40);
    this.h.onMessages(this.messages.slice());
  }

  private seedThreats(now: number): void {
    for (let i = 0; i < 9; i++) {
      const t = this.createThreat(now, true);
      if (t) this.threats.set(t.id, t);
    }
  }

  private createThreat(now: number, aged: boolean): DemoThreat | null {
    const origin = pick(ORIGINS);
    const type = pick(origin.types);
    const heading = (((origin.heading + rnd(-28, 28)) % 360) + 360) % 360;
    const speed = DEMO_SPEED_KMH[type] * rnd(0.85, 1.12);
    const ttlS = rnd(...DEMO_LIFETIME_S[type]);
    const age = aged ? rnd(0.15, 0.8) * ttlS : 0;
    const lat0 = origin.lat + rnd(-0.45, 0.45);
    const lon0 = origin.lon + rnd(-0.55, 0.55);

    // Position actuelle = point de départ avancé du temps déjà écoulé.
    const distKm = (speed * age) / 3600;
    const rad = (heading * Math.PI) / 180;
    const lat = lat0 + (Math.cos(rad) * distKm) / 111.32;
    const lon = lon0 + (Math.sin(rad) * distKm) / (111.32 * Math.cos((lat0 * Math.PI) / 180));
    if (lat < 44.2 || lat > 52.4 || lon < 22.3 || lon > 40.2) return null;

    const city = nearestCity(lat, lon);
    const count = type === 'uav' ? Math.ceil(rnd(1, 4)) : type === 'kab' ? Math.ceil(rnd(1, 3)) : 1;
    const id = `demo-${this.seq++}`;
    const seenAt = now - age * 1000;
    const updatedAt = new Date(seenAt).toISOString();
    const trail: NonNullable<Threat['trail']> = [];
    if (aged) {
      const stepS = Math.max(20, ttlS / 12);
      const pts = Math.min(10, Math.floor(age / stepS));
      for (let i = pts; i >= 1; i--) {
        const backKm = (speed * i * stepS) / 3600;
        const blat = lat - (Math.cos(rad) * backKm) / 111.32;
        const blon = lon - (Math.sin(rad) * backKm) / (111.32 * Math.cos((lat * Math.PI) / 180));
        trail.push({ lat: blat, lon: blon, t: new Date(seenAt - i * stepS * 1000).toISOString() });
      }
    }

    return {
      id,
      type,
      region: regionUkOf(city.iso),
      locality: city.name,
      lat,
      lon,
      heading,
      count,
      confidenceLevel: type === 'unknown' || type === 'recon' ? 'medium' : 'high',
      sourceCount: Math.ceil(rnd(1, 5)),
      updatedAt,
      status: 'active',
      trail: trail.length >= 2 ? trail : undefined,
      uncertaintyKm: type === 'uav' ? 12 : undefined,
      positionQuality: 'confirmed',
      lifecycle: 'confirmed',
      bornAt: seenAt,
      ttlMs: ttlS * 1000,
      speedKmh: speed,
      nextTrailAt: now + 12_000,
    };
  }

  private tick(): void {
    const now = Date.now();
    const dt = Math.min(5, Math.max(0.2, (now - this.lastTickAt) / 1000));
    this.lastTickAt = now;

    for (const [id, t] of [...this.threats]) {
      const speed = t.speedKmh * rnd(0.97, 1.03);
      const rad = ((t.heading ?? 0) * Math.PI) / 180;
      const distKm = (speed * dt) / 3600;
      t.lat += (Math.cos(rad) * distKm) / 111.32;
      t.lon += (Math.sin(rad) * distKm) / (111.32 * Math.cos((t.lat * Math.PI) / 180));
      t.updatedAt = new Date(now).toISOString();
      const age = now - t.bornAt;
      const done = age > t.ttlMs || t.lat < 43.9 || t.lat > 52.6 || t.lon < 21.8 || t.lon > 40.6;
      if (done) {
        this.threats.delete(id);
        this.h.onRemove(id);
        continue;
      }
      const city = nearestCity(t.lat, t.lon);
      if (city.name !== t.locality) {
        t.locality = city.name;
        t.region = regionUkOf(city.iso);
      }
      if (now >= t.nextTrailAt) {
        t.nextTrailAt = now + 15_000;
        t.trail = [...(t.trail ?? []), { lat: t.lat, lon: t.lon, t: t.updatedAt }].slice(-14);
      }
      this.h.onUpsert(publicThreat(t));
    }

    if (now >= this.nextSpawnAt) {
      this.nextSpawnAt = now + rnd(4500, 9000);
      if (this.threats.size < 16) {
        const t = this.createThreat(now, false);
        if (t) {
          this.threats.set(t.id, t);
          this.h.onUpsert(publicThreat(t));
        }
      }
    }

    if (now >= this.nextAlertChangeAt) {
      this.nextAlertChangeAt = now + rnd(9000, 20000);
      this.mutateAlerts(now);
    }

    if (now >= this.nextEventAt) {
      this.nextEventAt = now + rnd(9000, 16000);
      this.emitEvent(now);
    }
  }

  /* ---------- Alertes simulées ---------- */

  private makeAlerts(iso: string, level: 'red' | 'yellow', n: number, startedAt: number): RawAlert[] {
    const out: RawAlert[] = [];
    for (let i = 0; i < n; i++) {
      out.push({
        id: `demo-alert-${this.alertSeq++}`,
        type: 'district',
        slug: '',
        nameUk: '',
        nameEn: DISTRICT_NAMES[i % DISTRICT_NAMES.length],
        oblastSlug: iso,
        level,
        startedAt,
      });
    }
    // Alerte « ville » pour Kyiv, comme dans les données réelles.
    if (iso === 'UA-30' && oblastByIdIso('UA-30')) {
      out.push({ id: `demo-alert-${this.alertSeq++}`, type: 'state', slug: 'kyiv', nameUk: '', nameEn: 'Kyiv', oblastSlug: iso, level, startedAt });
    }
    return out;
  }

  private activeIsos(): Map<string, 'red' | 'yellow'> {
    const m = new Map<string, 'red' | 'yellow'>();
    for (const a of this.alerts) {
      const iso = (a.oblastSlug || '').toUpperCase();
      if (!iso) continue;
      if (a.level === 'red' || !m.has(iso)) m.set(iso, a.level);
    }
    return m;
  }

  private seedAlerts(now: number): void {
    this.alerts = [];
    const reds: Array<[string, number]> = [['UA-63', 3], ['UA-32', 3], ['UA-51', 2], ['UA-23', 2]];
    for (const [iso, n] of reds) this.alerts.push(...this.makeAlerts(iso, 'red', n, now - rnd(8, 95) * 60_000));
    const yellows: Array<[string, number]> = [['UA-12', 2], ['UA-35', 1], ['UA-46', 1], ['UA-53', 1]];
    for (const [iso, n] of yellows) this.alerts.push(...this.makeAlerts(iso, 'yellow', n, now - rnd(5, 50) * 60_000));
  }

  private removeOblast(iso: string): void {
    this.alerts = this.alerts.filter((a) => (a.oblastSlug || '').toUpperCase() !== iso);
  }

  private mutateAlerts(now: number): void {
    const active = this.activeIsos();
    const roll = Math.random();
    const inactive = DEMO_PRIORITY.filter((iso) => !active.has(iso) && BY_ISO.has(iso) && iso !== 'UA-43' && iso !== 'UA-40');
    const redIsos = [...active.entries()].filter(([, l]) => l === 'red').map(([iso]) => iso);
    const yellowIsos = [...active.entries()].filter(([, l]) => l === 'yellow').map(([iso]) => iso);

    if (roll < 0.32 && inactive.length > 0) {
      // Nouvelle alerte rouge dans un oblast prioritaire.
      const pool = inactive.filter((iso) => DEMO_PRIORITY.indexOf(iso) < 9);
      const iso = pick(pool.length > 0 ? pool : inactive);
      this.alerts.push(...this.makeAlerts(iso, 'red', Math.ceil(rnd(1, 4)), now - rnd(0, 12) * 1000));
    } else if (roll < 0.5 && yellowIsos.length < 6 && inactive.length > 0) {
      const iso = pick(inactive);
      this.alerts.push(...this.makeAlerts(iso, 'yellow', Math.ceil(rnd(1, 3)), now - rnd(0, 10) * 1000));
    } else if (roll < 0.75 && yellowIsos.length > 0) {
      this.removeOblast(pick(yellowIsos));
    } else if (redIsos.length > 2) {
      const iso = pick(redIsos);
      this.removeOblast(iso);
      if (Math.random() < 0.45) {
        // Baisse : l'alerte rouge est levée, une alerte jaune (drones) reste.
        this.alerts.push(...this.makeAlerts(iso, 'yellow', 1, now - rnd(0, 5) * 1000));
      }
    }
    this.h.onAlerts(this.alerts.map((a) => ({ ...a })));
  }
}

function publicThreat(t: DemoThreat): Threat {
  return {
    id: t.id,
    type: t.type,
    region: t.region,
    locality: t.locality,
    lat: t.lat,
    lon: t.lon,
    heading: t.heading,
    count: t.count,
    confidenceLevel: t.confidenceLevel,
    sourceCount: t.sourceCount,
    updatedAt: t.updatedAt,
    status: t.status,
    trail: t.trail,
    uncertaintyKm: t.uncertaintyKm,
    positionQuality: t.positionQuality,
    lifecycle: t.lifecycle,
  };
}
