import { useState } from 'react';
import type { EndedAlert, OblastAlert, SourceState } from '../types';
import { getOblast } from '../data/oblasts';
import { fmtAgo, fmtClock, fmtDuration, plural } from '../lib/format';
import { IconChevron } from './Icons';
import { SourceBanner } from './SourceBanner';

interface Props {
  alerts: OblastAlert[];
  ended: EndedAlert[];
  source: SourceState;
  now: number;
}

function levelWord(level: 'red' | 'yellow'): string {
  return level === 'red' ? 'rouge' : 'jaune';
}

export function AlertsPanel({ alerts, ended, source, now }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const red = alerts.filter((a) => a.level === 'red');
  const yellow = alerts.filter((a) => a.level === 'yellow');

  return (
    <div className="panel">
      <SourceBanner source={source} now={now} subject="alerts" />

      <div className="alerts-intro">
        <div className="intro-row">
          <span className="lg lg-red" aria-hidden="true" />
          <span>
            <b>Rouge</b> — missiles, aviation, alerte générale
          </span>
        </div>
        <div className="intro-row">
          <span className="lg lg-yellow" aria-hidden="true" />
          <span>
            <b>Jaune</b> — menace de drones
          </span>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="empty">
          <div className="empty-ico empty-ico-ok" aria-hidden="true">
            ✓
          </div>
          <div className="empty-title">Aucune alerte active</div>
          <p className="empty-text">
            {source.mode === 'live' || source.mode === 'demo'
              ? "Aucun oblast n'est actuellement en alerte aérienne."
              : 'Les alertes apparaîtront ici dès que la source répondra.'}
          </p>
        </div>
      ) : (
        <ul className="alert-list">
          {alerts.map((a) => {
            const o = getOblast(a.iso);
            const elapsed = now - a.startedAt;
            const isOpen = expanded === a.iso;
            const localZones = a.items.filter((i) => i.type !== 'state').length;
            {
              /* les entrées « state » sont souvent des alertes de ville (Kyiv…) : on les compte aussi */
            }
            const zones = a.items.length;
            return (
              <li key={a.iso} className={`alert-card alert-${a.level}`}>
                <button
                  type="button"
                  className="alert-head"
                  onClick={() => setExpanded(isOpen ? null : a.iso)}
                  aria-expanded={isOpen}
                  aria-controls={`alert-details-${a.iso}`}
                >
                  <span className="alert-badge">
                    <span className={`lg lg-${a.level}`} aria-hidden="true" />
                    {a.level === 'red' ? 'Rouge' : 'Jaune'}
                  </span>
                  <span className="alert-title">
                    <span className="alert-name">{o?.nameFr ?? a.iso}</span>
                    <span className="alert-sub">
                      depuis {fmtClock(a.startedAt)} · {zones} {plural(zones, 'zone locale')}
                      {localZones > 0 && zones !== localZones ? ` dont ${localZones} ${plural(localZones, 'district')}` : ''}
                    </span>
                  </span>
                  <span className="alert-timer">
                    <span className="timer-val">{fmtDuration(elapsed)}</span>
                    <span className="timer-lbl">écoulé</span>
                  </span>
                  <span className={`chev ${isOpen ? 'is-open' : ''}`} aria-hidden="true">
                    <IconChevron size={16} />
                  </span>
                </button>
                {isOpen && (
                  <div className="alert-details" id={`alert-details-${a.iso}`}>
                    <div className="details-title">Zones locales en alerte</div>
                    <ul className="zone-list">
                      {a.items.map((it) => (
                        <li key={it.key}>
                          <span className={`lg lg-${it.level} lg-sm`} aria-hidden="true" />
                          <span className="zone-name">{it.name}</span>
                          <span className="zone-since">{fmtClock(it.startedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {red.length > 0 && yellow.length > 0 && (
        <p className="alerts-count">
          Total : <b>{red.length}</b> {plural(red.length, 'oblast')} en rouge, <b>{yellow.length}</b> en jaune.
        </p>
      )}

      <section className="ended" aria-label="Alertes récemment levées">
        <h3 className="section-h">Récemment levées</h3>
        {ended.length === 0 ? (
          <p className="ended-empty">Aucune alerte levée depuis l'ouverture de l'application.</p>
        ) : (
          <ul className="ended-list">
            {ended.map((e) => {
              const o = getOblast(e.iso);
              return (
                <li key={`${e.iso}-${e.level}-${e.endedAt}`} className="ended-item">
                  <span className="ended-check" aria-hidden="true">
                    ✓
                  </span>
                  <span className="ended-main">
                    <span className="ended-name">{o?.nameFr ?? e.iso}</span>
                    <span className="ended-sub">
                      Alerte {levelWord(e.level)} · durée {fmtDuration(e.endedAt - e.startedAt)} · levée à {fmtClock(e.endedAt)} (
                      {fmtAgo(e.endedAt, now)})
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
