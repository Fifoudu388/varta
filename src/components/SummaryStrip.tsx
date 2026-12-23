import type { OblastAlert, Threat } from '../types';

export function SummaryStrip({ alerts, threats }: { alerts: OblastAlert[]; threats: Threat[] }) {
  const red = alerts.filter((a) => a.level === 'red').length;
  const yellow = alerts.filter((a) => a.level === 'yellow').length;
  const objects = threats.reduce((acc, t) => acc + Math.max(1, t.count || 1), 0);
  const tracks = threats.length;

  return (
    <section className="summary" aria-label="Résumé en un coup d'œil">
      <div className={`stat stat-red ${red > 0 ? 'is-hot' : ''}`}>
        <div className="stat-num">{red}</div>
        <div className="stat-label">Alerte{red > 1 ? 's' : ''} rouge{red > 1 ? 's' : ''}</div>
        <div className="stat-sub">missiles / générale</div>
      </div>
      <div className={`stat stat-yellow ${yellow > 0 ? 'is-warm' : ''}`}>
        <div className="stat-num">{yellow}</div>
        <div className="stat-label">Alerte{yellow > 1 ? 's' : ''} jaune{yellow > 1 ? 's' : ''}</div>
        <div className="stat-sub">menace de drones</div>
      </div>
      <div className={`stat stat-air ${objects > 0 ? 'is-air' : ''}`}>
        <div className="stat-num">{objects}</div>
        <div className="stat-label">Objet{objects > 1 ? 's' : ''} en vol</div>
        <div className="stat-sub">
          {tracks} piste{tracks > 1 ? 's' : ''} suivie{tracks > 1 ? 's' : ''}
        </div>
      </div>
    </section>
  );
}
