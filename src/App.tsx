import { useEffect, useState } from 'react';
import type { TabId } from './types';
import { useVarta } from './hooks/useVarta';
import { useNow } from './hooks/useNow';
import { Header } from './components/Header';
import { MapView, alertsAriaSummary } from './components/MapView';
import { SummaryStrip } from './components/SummaryStrip';
import { ThreatsPanel } from './components/ThreatsPanel';
import { AlertsPanel } from './components/AlertsPanel';
import { ExplosionsPanel } from './components/ExplosionsPanel';
import { JournalPanel } from './components/JournalPanel';
import { IconClose, ThreatGlyph } from './components/Icons';
import { LEGEND_TYPES, THREAT_META } from './lib/threat-meta';
import { playAlertChime, primeAudio } from './lib/sound';

const SOUND_KEY = 'varta.sound.v1';
const DEMO_KEY = 'varta.demo.v1';
const FX_KEY = 'varta.fx.v1';

function readBool(key: string, fallback: boolean, invert = false): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return fallback;
    return invert ? v !== '1' : v === '1';
  } catch {
    return fallback;
  }
}

function writeBool(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* stockage indisponible */
  }
}

export default function App() {
  const [demo, setDemo] = useState<boolean>(() => readBool(DEMO_KEY, false));
  const [soundOn, setSoundOn] = useState<boolean>(() => readBool(SOUND_KEY, true, true));
  const [fxOn, setFxOn] = useState<boolean>(() => readBool(FX_KEY, true));
  const [tab, setTab] = useState<TabId>('threats');
  const now = useNow(1000);
  const data = useVarta({ demo, soundOn });

  // Le son n'est autorisé par les navigateurs qu'après un premier geste.
  useEffect(() => {
    const onGesture = () => primeAudio();
    window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
    window.addEventListener('keydown', onGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, []);

  // Titre d'onglet : le nombre d'alertes rouges reste visible même sur un autre onglet.
  const redCount = data.alerts.filter((a) => a.level === 'red').length;
  const yellowCount = data.alerts.filter((a) => a.level === 'yellow').length;
  useEffect(() => {
    document.title = redCount > 0 ? `🔴 ${redCount} alerte${redCount > 1 ? 's' : ''} rouge${redCount > 1 ? 's' : ''} · Varta` : 'Varta — Veille aérienne de l’Ukraine en direct';
  }, [redCount]);

  const toggleDemo = () => {
    setDemo((v) => {
      const nv = !v;
      writeBool(DEMO_KEY, nv);
      return nv;
    });
  };

  const toggleSound = () => {
    setSoundOn((v) => {
      const nv = !v;
      writeBool(SOUND_KEY, nv);
      if (nv) {
        primeAudio();
        playAlertChime('yellow');
      }
      return nv;
    });
  };

  const toggleFx = () => {
    setFxOn((v) => {
      const nv = !v;
      writeBool(FX_KEY, nv);
      return nv;
    });
  };

  const trackCount = data.threats.length;
  const tabs: Array<{ id: TabId; label: string; count: number; hot?: boolean }> = [
    { id: 'threats', label: 'Menaces', count: trackCount },
    { id: 'alerts', label: 'Alertes', count: data.alerts.length, hot: redCount > 0 },
    { id: 'explosions', label: 'Explosions', count: data.events.length },
    { id: 'journal', label: 'Journal', count: data.journal.length },
  ];

  return (
    <div className="app">
      <Header
        threatsSource={data.threatsSource}
        alertsSource={data.alertsSource}
        eventsSource={data.eventsSource}
        demo={demo}
        onToggleDemo={toggleDemo}
        soundOn={soundOn}
        onToggleSound={toggleSound}
        now={now}
      />

      {demo && (
        <div className="strip strip-demo" role="status">
          <b>Mode démo</b> — données simulées pour tester l'interface, aucune donnée réelle n'est affichée.
        </div>
      )}
      {!data.online && (
        <div className="strip strip-offline" role="status">
          <b>Hors ligne</b> — les données affichées peuvent être incomplètes. Reconnexion automatique dès le retour du réseau.
        </div>
      )}

      <main className="workspace">
        <section className="map-pane" aria-label="Carte des menaces et des alertes">
          <MapView threats={data.threats} alerts={data.alerts} events={data.events} fxOn={fxOn} />
          <button
            type="button"
            className={`fx-toggle ${fxOn ? 'is-on' : ''}`}
            aria-pressed={fxOn}
            onClick={toggleFx}
            title={fxOn ? 'Masquer les animations des explosions et interceptions' : 'Afficher les animations des explosions et interceptions'}
          >
            <span className="fx-toggle-dot" aria-hidden="true" />
            <span>Animations</span>
            <span className="sr-only">{fxOn ? ' : affichées' : ' : masquées'}</span>
          </button>
          <div className="map-legend" aria-label="Légende">
            {LEGEND_TYPES.map((type) => (
              <span key={type} className="legend-chip">
                <ThreatGlyph color={THREAT_META[type].color} direction={false} size={11} />
                {THREAT_META[type].label}
              </span>
            ))}
            {redCount > 0 && (
              <span className="legend-chip legend-zone">
                <i className="zone-swatch zone-red" aria-hidden="true" />
                Alerte rouge
              </span>
            )}
            {yellowCount > 0 && (
              <span className="legend-chip legend-zone">
                <i className="zone-swatch zone-yellow" aria-hidden="true" />
                Alerte jaune
              </span>
            )}
            {data.events.length > 0 && (
              <>
                <span className="legend-chip">
                  <i className="ev-swatch ev-swatch-explosion" aria-hidden="true" />
                  Explosion
                </span>
                <span className="legend-chip">
                  <i className="ev-swatch ev-swatch-interception" aria-hidden="true" />
                  Interception
                </span>
              </>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {alertsAriaSummary(data.alerts)}
          </p>
        </section>

        <aside className="side-pane" aria-label="Détails en direct">
          <SummaryStrip alerts={data.alerts} threats={data.threats} />

          <nav className="tabs" role="tablist" aria-label="Sections">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                className={`tab ${tab === t.id ? 'is-active' : ''} ${t.hot ? 'is-hot' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <span className="tab-label">{t.label}</span>
                <span className="tab-count">{t.count}</span>
              </button>
            ))}
          </nav>

          <div className="tab-body" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'threats' && <ThreatsPanel threats={data.threats} source={data.threatsSource} now={now} />}
            {tab === 'alerts' && <AlertsPanel alerts={data.alerts} ended={data.ended} source={data.alertsSource} now={now} />}
            {tab === 'explosions' && <ExplosionsPanel events={data.events} source={data.eventsSource} now={now} />}
            {tab === 'journal' && <JournalPanel events={data.journal} now={now} />}
          </div>

          <footer className="side-foot">
            <p className="disclaimer">
              <b>Données indicatives.</b> Informations issues de sources publiques (OSINT), non officielles : elles peuvent être
              incomplètes ou en retard. Ne remplacez pas les sirènes ni les consignes des autorités.
            </p>
            <p className="credits">
              Menaces et explosions : Neptun (secours MegaNet) · Alertes : Tryvoha (secours MegaNet) · Fond : Esri, HERE,
              OpenStreetMap
            </p>
          </footer>
        </aside>
      </main>

      {data.toast && (
        <div className={`toast toast-${data.toast.level}`} role="alert">
          <span className="toast-dot" aria-hidden="true" />
          <div className="toast-body">
            <div className="toast-title">{data.toast.title}</div>
            {data.toast.detail && <div className="toast-detail">{data.toast.detail}</div>}
          </div>
          <button type="button" className="icon-btn sm toast-close" onClick={data.dismissToast} aria-label="Fermer l'alerte">
            <IconClose size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
