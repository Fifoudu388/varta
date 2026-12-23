import { useEffect, useRef, useState } from 'react';
import type { SourceState } from '../types';
import { fmtAgo } from '../lib/format';
import { IconClose, IconFlask, IconInfo, IconSoundOff, IconSoundOn, LogoMark } from './Icons';

interface HeaderProps {
  threatsSource: SourceState;
  alertsSource: SourceState;
  eventsSource: SourceState;
  demo: boolean;
  onToggleDemo: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  now: number;
}

type Tone = 'live' | 'warn' | 'down' | 'demo' | 'idle';

interface Summary {
  tone: Tone;
  label: string;
  title: string;
}

function overall(threatsSource: SourceState, alertsSource: SourceState, demo: boolean): Summary {
  if (demo) return { tone: 'demo', label: 'Démo', title: 'Mode démo : données simulées' };
  const modes = [threatsSource.mode, alertsSource.mode];
  if (modes.every((m) => m === 'live')) return { tone: 'live', label: 'En direct', title: 'Flux temps réel connecté et alertes à jour' };
  if (modes.every((m) => m === 'connecting')) return { tone: 'idle', label: 'Connexion…', title: 'Connexion aux sources en cours' };
  if (modes.every((m) => m === 'down')) return { tone: 'down', label: 'Hors service', title: 'Les sources sont indisponibles' };
  if (modes.includes('down')) return { tone: 'warn', label: 'Source coupée', title: 'Une source est indisponible' };
  if (modes.includes('fallback')) return { tone: 'warn', label: 'Secours', title: 'Une source de secours est utilisée' };
  return { tone: 'warn', label: 'Reconnexion…', title: 'Reconnexion automatique en cours' };
}

const DOT_TONE: Record<SourceState['mode'], Tone> = {
  live: 'live',
  fallback: 'warn',
  connecting: 'idle',
  reconnecting: 'warn',
  down: 'down',
  demo: 'demo',
};

function SourceRow({ name, state, now }: { name: string; state: SourceState; now: number }) {
  const tone = DOT_TONE[state.mode];
  return (
    <li className="src-row">
      <span className={`dot dot-${tone} ${tone === 'live' ? 'dot-pulse' : ''}`} aria-hidden="true" />
      <div className="src-main">
        <div className="src-name">{name}</div>
        <div className="src-label">{state.label}</div>
        {state.lastError && (state.mode === 'down' || state.mode === 'reconnecting') && (
          <div className="src-err">Dernière erreur : {state.lastError}</div>
        )}
      </div>
      <div className="src-ok">{state.lastOkAt ? fmtAgo(state.lastOkAt, now) : '—'}</div>
    </li>
  );
}

export function Header({ threatsSource, alertsSource, eventsSource, demo, onToggleDemo, soundOn, onToggleSound, now }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const popRef = useRef<HTMLDivElement | null>(null);
  const sum = overall(threatsSource, alertsSource, demo);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header className="header">
      <div className="brand">
        <LogoMark size={32} />
        <div className="brand-text">
          <span className="brand-name">VARTA</span>
          <span className="brand-sub">Veille aérienne · Ukraine</span>
        </div>
      </div>

      <div className="header-actions">
        <div className="status-wrap" ref={popRef}>
          <button
            type="button"
            className={`status-pill tone-${sum.tone}`}
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="dialog"
            title={sum.title}
          >
            <span className={`dot dot-${sum.tone} ${sum.tone === 'live' ? 'dot-pulse' : ''}`} aria-hidden="true" />
            <span className="status-label">{sum.label}</span>
            <IconInfo size={14} />
          </button>
          {open && (
            <div className="status-pop" role="dialog" aria-label="État des sources">
              <div className="pop-head">
                <span>État des sources</span>
                <button type="button" className="icon-btn sm" onClick={() => setOpen(false)} aria-label="Fermer">
                  <IconClose size={14} />
                </button>
              </div>
              <ul className="src-list">
                <SourceRow name="Menaces en vol" state={threatsSource} now={now} />
                <SourceRow name="Alertes par oblast" state={alertsSource} now={now} />
                <SourceRow name="Explosions et interceptions" state={eventsSource} now={now} />
              </ul>
              <p className="pop-note">
                Menaces : Neptun (flux temps réel, sondage toutes les 8 s en secours). Alertes : Tryvoha (une requête toutes les 30 s),
                secours MegaNet. Explosions et interceptions : messages des chaînes Telegram via Neptun (une requête toutes les 30 s).
                Reconnexion automatique.
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`icon-btn ${soundOn ? 'is-on' : ''}`}
          onClick={onToggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Couper le son des nouvelles alertes' : 'Activer le son des nouvelles alertes'}
          title={soundOn ? 'Son des nouvelles alertes : activé' : 'Son des nouvelles alertes : coupé'}
        >
          {soundOn ? <IconSoundOn size={18} /> : <IconSoundOff size={18} />}
        </button>

        <button
          type="button"
          className={`demo-btn ${demo ? 'is-on' : ''}`}
          onClick={onToggleDemo}
          aria-pressed={demo}
          aria-label={demo ? 'Revenir aux données réelles' : 'Activer le mode démo (données simulées)'}
          title={demo ? 'Revenir aux données réelles' : 'Mode démo : données simulées'}
        >
          <IconFlask size={17} />
          <span className="demo-btn-text">{demo ? 'Quitter' : 'Démo'}</span>
        </button>
      </div>
    </header>
  );
}
