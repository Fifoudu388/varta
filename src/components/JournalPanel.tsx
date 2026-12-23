import type { JournalEvent } from '../types';
import { fmtAgo, fmtClock } from '../lib/format';
import { THREAT_META } from '../lib/threat-meta';
import { ThreatGlyph } from './Icons';

export function JournalPanel({ events, now }: { events: JournalEvent[]; now: number }) {
  if (events.length === 0) {
    return (
      <div className="panel">
        <div className="empty">
          <div className="empty-ico" aria-hidden="true">
            ☰
          </div>
          <div className="empty-title">Journal vide pour l'instant</div>
          <p className="empty-text">
            Le journal se remplit dès qu'une piste apparaît ou disparaît, ou qu'une alerte commence ou se termine pendant que
            l'application est ouverte.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <ol className="journal">
        {events.map((e) => {
          const color =
            e.kind === 'alert-start'
              ? e.level === 'red'
                ? 'var(--red)'
                : 'var(--yellow)'
              : e.kind === 'alert-end'
                ? 'var(--green)'
                : e.threatType
                  ? THREAT_META[e.threatType].color
                  : '#94a3b8';
          return (
            <li key={e.id} className={`j-item j-${e.kind}`}>
              <span className="j-time">{fmtClock(e.at, true)}</span>
              <span className="j-mark" style={{ ['--mc' as string]: color }} aria-hidden="true">
                {e.kind === 'alert-end' ? (
                  '✓'
                ) : e.kind === 'threat-gone' ? (
                  <span className="j-dash" />
                ) : e.threatType ? (
                  <ThreatGlyph color={color} direction={false} size={12} />
                ) : (
                  <span className="j-dot" />
                )}
              </span>
              <span className="j-body">
                <span className="j-title">{e.title}</span>
                {e.detail && <span className="j-detail">{e.detail}</span>}
                <span className="j-ago">{fmtAgo(e.at, now)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
