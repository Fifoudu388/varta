import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AlertLevel,
  EndedAlert,
  JournalEvent,
  OblastAlert,
  RawAlert,
  SourceState,
  Threat,
} from '../types';
import { NeptunClient } from '../services/neptun';
import { NeptunMessagesClient } from '../services/neptun-messages';
import { AlertsClient } from '../services/alerts-sources';
import { DemoClient } from '../services/demo';
import { createEventState, ingestMessages, type LiveEvent, type RawMessage } from '../lib/events';
import { aggregateAlerts, loadEnded, mergeEnded, saveEnded, type ActiveStateMap } from '../lib/alerts';
import { getOblast, regionNameFr } from '../data/oblasts';
import { fmtClock, fmtDuration, translitUk } from '../lib/format';
import { threatLabel } from '../lib/threat-meta';
import { playAlertChime, vibrate } from '../lib/sound';

export interface Toast {
  id: number;
  level: AlertLevel;
  title: string;
  detail?: string;
}

export interface VartaData {
  threats: Threat[];
  threatsSource: SourceState;
  alerts: OblastAlert[];
  ended: EndedAlert[];
  alertsSource: SourceState;
  events: LiveEvent[];
  eventsSource: SourceState;
  journal: JournalEvent[];
  toast: Toast | null;
  online: boolean;
  dismissToast: () => void;
}

const CONNECTING: SourceState = { mode: 'connecting', label: 'Connexion…', lastOkAt: null };

/** Réduit l'état d'une piste pour le journal / les toasts. */
function threatPlace(t: Threat): string {
  const region = regionNameFr(t.region, translitUk);
  const loc = t.locality ? translitUk(t.locality) : undefined;
  return [region, loc].filter(Boolean).join(' · ') || 'Zone non précisée';
}

export function useVarta(opts: { demo: boolean; soundOn: boolean }): VartaData {
  const { demo, soundOn } = opts;
  const [threats, setThreats] = useState<Threat[]>([]);
  const [alerts, setAlerts] = useState<OblastAlert[]>([]);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [ended, setEnded] = useState<EndedAlert[]>(() => loadEnded());
  const [journal, setJournal] = useState<JournalEvent[]>([]);
  const [threatsSource, setThreatsSource] = useState<SourceState>(demo ? { mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: Date.now() } : { ...CONNECTING, label: 'Menaces · connexion…' });
  const [alertsSource, setAlertsSource] = useState<SourceState>(demo ? { mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: Date.now() } : { ...CONNECTING, label: 'Alertes · connexion…' });
  const [eventsSource, setEventsSource] = useState<SourceState>(demo ? { mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: Date.now() } : { ...CONNECTING, label: 'Messages · connexion…' });
  const [toast, setToast] = useState<Toast | null>(null);
  const [online, setOnline] = useState<boolean>(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));

  const threatsRef = useRef<Map<string, Threat>>(new Map());
  const alertStateRef = useRef<ActiveStateMap>({});
  const alertInitRef = useRef(false);
  const threatsInitRef = useRef(false);
  const genRef = useRef(0);
  const soundRef = useRef(soundOn);
  const demoRef = useRef(demo);
  const journalSeq = useRef(0);
  const toastSeq = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRef = useRef<(() => void) | null>(null);

  soundRef.current = soundOn;

  const dismissToast = useCallback(() => setToast(null), []);

  const pushJournal = useCallback((events: JournalEvent[]) => {
    if (events.length === 0) return;
    setJournal((prev) => [...events.slice().reverse(), ...prev].slice(0, 80));
  }, []);

  // Réseau : suivi en ligne / hors ligne.
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      refreshRef.current?.();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const gen = ++genRef.current;
    const alive = () => genRef.current === gen;
    const isDemo = demo;
    demoRef.current = isDemo;

    // Réinitialise l'état local pour la nouvelle session (réelle ou démo).
    threatsRef.current = new Map();
    alertStateRef.current = {};
    alertInitRef.current = false;
    threatsInitRef.current = false;
    setThreats([]);
    setAlerts([]);
    setEvents([]);
    setJournal([]);
    setToast(null);
    setEnded(isDemo ? [] : loadEnded());
    setThreatsSource(isDemo ? { mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: Date.now() } : { ...CONNECTING, label: 'Menaces · connexion…' });
    setAlertsSource(isDemo ? { mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: Date.now() } : { ...CONNECTING, label: 'Alertes · connexion…' });
    setEventsSource(isDemo ? { mode: 'demo', label: 'Mode démo · données simulées', lastOkAt: Date.now() } : { ...CONNECTING, label: 'Messages · connexion…' });

    const jEvent = (kind: JournalEvent['kind'], title: string, detail?: string, extra?: Partial<JournalEvent>): JournalEvent => ({
      id: `j-${gen}-${journalSeq.current++}`,
      at: Date.now(),
      kind,
      title,
      detail,
      ...extra,
    });

    /* ---------- Menaces ---------- */

    const startThreat = (t: Threat, prev: Threat | undefined, isNew: boolean) => {
      const now = Date.now();
      const merged: Threat = { ...t, trail: t.trail ?? prev?.trail, firstSeenAt: prev?.firstSeenAt ?? now };
      threatsRef.current.set(merged.id, merged);
      if (isNew) {
        pushJournal([
          jEvent('threat-new', `Nouvelle piste : ${threatLabel(merged.type, merged.count)}`, threatPlace(merged), { threatType: merged.type }),
        ]);
      }
    };

    const onSnapshot = (list: Threat[]) => {
      if (!alive()) return;
      const first = !threatsInitRef.current;
      threatsInitRef.current = true;
      const incoming = new Map(list.map((t) => [t.id, t]));
      const gone: Threat[] = [];
      const goneEvents: JournalEvent[] = [];
      if (!first) {
        for (const [id, prev] of threatsRef.current) {
          if (!incoming.has(id)) {
            gone.push(prev);
            goneEvents.push(
              jEvent('threat-gone', `Fin de suivi : ${threatLabel(prev.type, prev.count)}`, threatPlace(prev), { threatType: prev.type }),
            );
          }
        }
      }
      const fresh: Threat[] = [];
      for (const t of list) {
        const prev = threatsRef.current.get(t.id);
        const merged: Threat = { ...t, trail: t.trail ?? prev?.trail, firstSeenAt: prev?.firstSeenAt ?? Date.now() };
        fresh.push(merged);
      }
      threatsRef.current = new Map(fresh.map((t) => [t.id, t]));
      setThreats(fresh);
      if (goneEvents.length > 0) pushJournal(goneEvents);
    };

    const onUpsert = (t: Threat) => {
      if (!alive()) return;
      const prev = threatsRef.current.get(t.id);
      const isNew = !prev && threatsInitRef.current;
      startThreat(t, prev, isNew);
      setThreats([...threatsRef.current.values()]);
    };

    const onRemove = (id: string) => {
      if (!alive()) return;
      const prev = threatsRef.current.get(id);
      if (!prev) return;
      threatsRef.current.delete(id);
      setThreats([...threatsRef.current.values()]);
      pushJournal([jEvent('threat-gone', `Fin de suivi : ${threatLabel(prev.type, prev.count)}`, threatPlace(prev), { threatType: prev.type })]);
    };

    /* ---------- Alertes ---------- */

    const onAlerts = (raw: RawAlert[], fromFallback: boolean) => {
      if (!alive()) return;
      const now = Date.now();
      const first = !alertInitRef.current;
      const prevState = alertStateRef.current;
      const res = aggregateAlerts(raw, prevState, now, fromFallback ? ['UA-40', 'UA-43'] : []);
      alertStateRef.current = res.nextState;
      alertInitRef.current = true;
      setAlerts(res.active);
      setEnded((prevEnded) => {
        const merged = mergeEnded(prevEnded, res.ended, now);
        if (!isDemo) saveEnded(merged);
        return merged;
      });
      if (first) return;

      const events: JournalEvent[] = [];
      const newReds: OblastAlert[] = [];

      for (const e of res.ended) {
        const name = getOblast(e.iso)?.nameFr ?? e.iso;
        const lvl = e.level === 'red' ? 'rouge' : 'jaune';
        events.push(
          jEvent('alert-end', `Alerte ${lvl} levée — ${name}`, `Durée : ${fmtDuration(e.endedAt - e.startedAt)}`, { level: e.level }),
        );
      }
      for (const a of res.active) {
        const prevLevel = prevState[a.iso]?.level;
        if (a.level === prevLevel) continue;
        const name = getOblast(a.iso)?.nameFr ?? a.iso;
        const zones = a.items.length > 1 ? ` · ${a.items.length} zones locales` : '';
        if (a.level === 'red') {
          newReds.push(a);
          events.push(jEvent('alert-start', `Alerte rouge — ${name}`, `Depuis ${fmtClock(a.startedAt)}${zones}`, { level: 'red' }));
        } else if (!prevLevel) {
          events.push(jEvent('alert-start', `Alerte jaune (drones) — ${name}`, `Depuis ${fmtClock(a.startedAt)}${zones}`, { level: 'yellow' }));
        }
      }
      pushJournal(events);

      if (newReds.length > 0 && soundRef.current) {
        playAlertChime('red');
        vibrate([120, 60, 120]);
        const lead = newReds[0];
        const name = getOblast(lead.iso)?.nameFr ?? lead.iso;
        const detail = newReds.length > 1 ? `+ ${newReds.length - 1} autre${newReds.length > 2 ? 's' : ''} oblast${newReds.length > 2 ? 's' : ''} en alerte rouge` : `Depuis ${fmtClock(lead.startedAt)}`;
        const id = ++toastSeq.current;
        setToast({ id, level: 'red', title: `Alerte rouge — ${name}`, detail });
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => {
          if (alive()) setToast((cur) => (cur && cur.id === id ? null : cur));
        }, 7000);
      }
    };

    /* ---------- Explosions et interceptions (messages des chaînes) ---------- */

    let eventState = createEventState();
    const onMessages = (raw: RawMessage[]) => {
      if (!alive()) return;
      const res = ingestMessages(eventState, raw, Date.now());
      eventState = res.state;
      setEvents(res.active);
    };

    /* ---------- Démarrage des clients ---------- */

    let stopAll: () => void;
    if (isDemo) {
      const demoClient = new DemoClient({
        onSnapshot,
        onUpsert,
        onRemove,
        onAlerts: (raw) => onAlerts(raw, false),
        onMessages,
        onStatus: (s) => {
          if (!alive()) return;
          setThreatsSource(s);
          setAlertsSource(s);
          setEventsSource(s);
        },
      });
      demoClient.start();
      refreshRef.current = null;
      stopAll = () => demoClient.stop();
    } else {
      const neptun = new NeptunClient({
        onSnapshot,
        onUpsert,
        onRemove,
        onStatus: (s) => {
          if (alive()) setThreatsSource(s);
        },
      });
      const alertsClient: AlertsClient = new AlertsClient({
        onAlerts: (raw) => onAlerts(raw, alertsClient.usingFallback),
        onStatus: (s) => {
          if (alive()) setAlertsSource(s);
        },
      });
      const messagesClient = new NeptunMessagesClient({
        onMessages,
        onStatus: (s) => {
          if (alive()) setEventsSource(s);
        },
      });
      neptun.start();
      alertsClient.start();
      messagesClient.start();
      refreshRef.current = () => {
        alertsClient.refreshNow();
        messagesClient.refreshNow();
      };
      stopAll = () => {
        neptun.stop();
        alertsClient.stop();
        messagesClient.stop();
      };
    }

    return () => {
      stopAll();
      refreshRef.current = null;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [demo, pushJournal]);

  return { threats, threatsSource, alerts, ended, alertsSource, events, eventsSource, journal, toast, online, dismissToast };
}
