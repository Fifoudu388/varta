import type { SourceState } from '../types';
import { fmtAgo } from '../lib/format';

/** Bandeau d'état discret quand une source n'est pas en fonctionnement normal. */
export function SourceBanner({ source, now, subject }: { source: SourceState; now: number; subject: 'threats' | 'alerts' | 'events' }) {
  const { mode, lastOkAt, lastError } = source;
  if (mode === 'live' || mode === 'demo') return null;

  const last = lastOkAt ? `Dernières données : ${fmtAgo(lastOkAt, now)}.` : 'Aucune donnée reçue pour le moment.';
  let tone: 'info' | 'warn' | 'down' = 'info';
  let text: string;

  if (mode === 'connecting') {
    text = subject === 'threats' ? 'Connexion au flux des menaces…' : subject === 'alerts' ? 'Chargement des alertes…' : 'Chargement des messages des chaînes de veille…';
  } else if (mode === 'fallback') {
    tone = 'warn';
    text =
      subject === 'threats'
        ? `Flux temps réel interrompu (${lastError ?? 'connexion perdue'}). Sondage de secours toutes les 8 s.`
        : subject === 'alerts'
          ? 'Tryvoha est indisponible : les alertes viennent de la source de secours MegaNet.'
          : 'Source des messages en mode de secours.';
  } else if (mode === 'reconnecting') {
    tone = 'warn';
    text = `Reconnexion automatique en cours${lastError ? ` (${lastError})` : ''}. ${last}`;
  } else {
    tone = 'down';
    text = `Source indisponible${lastError ? ` (${lastError})` : ''}. Nouvelle tentative automatique. ${last}`;
  }

  return (
    <div className={`src-banner banner-${tone}`} role="status">
      <span className={`dot dot-${tone === 'down' ? 'down' : tone === 'warn' ? 'warn' : 'idle'} ${mode !== 'connecting' ? 'dot-pulse' : ''}`} aria-hidden="true" />
      <span>
        {text}
        {mode === 'down' && (
          <>
            {' '}
            Vous pouvez activer le <b>mode démo</b> en haut de l'écran.
          </>
        )}
      </span>
    </div>
  );
}
