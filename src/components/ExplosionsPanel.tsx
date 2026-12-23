import type { LiveEvent } from '../lib/events';
import type { SourceState } from '../types';
import { fmtAgo, fmtClock, plural } from '../lib/format';
import { useTranslations } from '../hooks/useTranslations';
import { SourceBanner } from './SourceBanner';

interface Props {
  events: LiveEvent[];
  source: SourceState;
  now: number;
}

function kindLabel(kind: LiveEvent['kind']): string {
  return kind === 'explosion' ? 'Explosion' : 'Interception';
}

function EventGlyph({ kind }: { kind: LiveEvent['kind'] }) {
  if (kind === 'explosion') {
    return (
      <svg width={17} height={17} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 1.8 14.5 8.4 21.4 6l-3.7 6.1L23 15.2l-7 .8 1.2 7-5.2-4.8-5.2 4.8 1.2-7-7-.8 5.3-3.1L2.6 6l6.9 2.4z"
          fill="currentColor"
          stroke="rgba(6,10,18,.65)"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width={17} height={17} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M13.6 1.8 4.2 13.4h6.3L9.4 22.2 20 9.9h-6.4z"
        fill="currentColor"
        stroke="rgba(6,10,18,.65)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExplosionsPanel({ events, source, now }: Props) {
  const tr = useTranslations(events.map((e) => e.text));
  return (
    <div className="panel">
      <SourceBanner source={source} now={now} subject="events" />

      <div className="ev-note">
        <b>Chaînes Telegram reprises par Neptun.</b> Informations indicatives, à confirmer. Les messages proches, au même endroit
        et dans les 5 minutes, sont regroupés. Traduction automatique en français ; le texte d'origine reste affiché en petit.
      </div>

      {events.length === 0 ? (
        <div className="empty">
          <div className="empty-ico" aria-hidden="true">
            ✦
          </div>
          <div className="empty-title">Aucune explosion ni interception récente</div>
          <p className="empty-text">
            {source.mode === 'live' || source.mode === 'demo'
              ? "Aucun message des chaînes de veille ne signale d'explosion, d'impact ou de tir de défense aérienne dans les 30 dernières minutes."
              : 'Les signaux apparaîtront ici dès que la source des messages répondra.'}
          </p>
        </div>
      ) : (
        <ul className="ev-list">
          {events.map((e) => (
            <li key={e.id} className={`ev-card ev-card-${e.kind}`}>
              <span className={`ev-badge ev-badge-${e.kind}`} aria-hidden="true">
                <EventGlyph kind={e.kind} />
              </span>
              <div className="ev-main">
                <div className="ev-top">
                  <span className={`ev-kind ev-kind-${e.kind}`}>{kindLabel(e.kind)}</span>
                  <span className="ev-time">
                    {fmtClock(e.at, true)} · {fmtAgo(e.at, now)}
                  </span>
                </div>
                <div className={`ev-place ${e.placed ? '' : 'ev-place-unknown'}`}>
                  {e.place}
                  {e.placed && e.approx && (
                    <span className="ev-approx" title="Position approximative : le message ne cite que l'oblast">
                      ≈ centre de l'oblast
                    </span>
                  )}
                </div>
                {tr[e.text] ? (
                  <>
                    <p className="ev-text ev-text-fr">{tr[e.text]}</p>
                    <p className="ev-text-orig" lang="uk">
                      {e.text}
                    </p>
                  </>
                ) : (
                  <p className="ev-text">{e.text}</p>
                )}
                {e.sources > 1 && (
                  <div className="ev-meta">
                    {e.sources} messages regroupés · {e.channels.length} {plural(e.channels.length, 'chaîne')}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
