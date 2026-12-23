import type { SourceState, Threat } from '../types';
import { THREAT_META, THREAT_ORDER } from '../lib/threat-meta';
import { fmtAgo, headingLabel, translitUk } from '../lib/format';
import { oblastByUkName, regionNameFr } from '../data/oblasts';
import { threatTextsForTranslation, useTranslations, type TranslationMap } from '../hooks/useTranslations';
import { ThreatGlyph } from './Icons';
import { SourceBanner } from './SourceBanner';

interface Props {
  threats: Threat[];
  source: SourceState;
  now: number;
}

const RANK = new Map(THREAT_ORDER.map((t, i) => [t, i]));

function placeOf(t: Threat, tr: TranslationMap): string {
  const region = t.region ? (oblastByUkName(t.region) ? regionNameFr(t.region, translitUk) : tr[t.region] ?? translitUk(t.region)) : undefined;
  const district = t.district ? translitUk(t.district) : undefined;
  const loc = t.locality ? translitUk(t.locality) : undefined;
  const parts = [region, district, loc].filter(Boolean);
  if (parts.length === 0) return t.sea ? 'Zone maritime' : 'Zone non précisée';
  return parts.join(' · ');
}

export function ThreatsPanel({ threats, source, now }: Props) {
  const tr = useTranslations(threatTextsForTranslation(threats));
  const sorted = [...threats].sort((a, b) => {
    const r = (RANK.get(a.type) ?? 9) - (RANK.get(b.type) ?? 9);
    if (r !== 0) return r;
    if (b.count !== a.count) return b.count - a.count;
    return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
  });

  return (
    <div className="panel">
      <SourceBanner source={source} now={now} subject="threats" />

      {sorted.length === 0 ? (
        <div className="empty">
          <div className="empty-ico" aria-hidden="true">
            <ThreatGlyph color="#5f7393" direction />
          </div>
          <div className="empty-title">Aucune piste active</div>
          <p className="empty-text">
            {source.mode === 'live' || source.mode === 'demo'
              ? "Aucune menace aérienne n'est signalée au-dessus de l'Ukraine pour le moment."
              : 'Les menaces apparaîtront ici dès que la source répondra.'}
          </p>
        </div>
      ) : (
        <ul className="threat-list">
          {sorted.map((t) => {
            const meta = THREAT_META[t.type];
            const updated = Date.parse(t.updatedAt);
            const cap = t.heading !== null ? headingLabel(t.heading) : null;
            const name = t.count > 1 ? `${t.count} × ${meta.label}` : meta.labelOne;
            // Texte Neptun (title / explanationShort) : traduction française principale, original en petit.
            const signalOrig = t.explanationShort || t.title || '';
            const signalFr = signalOrig ? tr[signalOrig] : undefined;
            return (
              <li key={t.id} className="threat-card" style={{ ['--c' as string]: meta.color }}>
                <span className="threat-glyph" aria-hidden="true">
                  <ThreatGlyph color={meta.color} direction={t.heading !== null} size={18} />
                </span>
                <div className="threat-main">
                  <div className="threat-top">
                    <span className="threat-name">{name}</span>
                    {t.confidenceLevel === 'low' && <span className="chip chip-warn">à confirmer</span>}
                  </div>
                  <div className="threat-place">{placeOf(t, tr)}</div>
                  {signalOrig && (
                    <div className="threat-signal">
                      <span className="threat-sig-fr">{signalFr ?? signalOrig}</span>
                      {signalFr && (
                        <span className="threat-sig-orig" lang="uk">
                          {signalOrig}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="threat-meta">
                    {cap && (
                      <span>
                        Cap {cap.degrees}° · {cap.cardinal}
                      </span>
                    )}
                    {t.sourceCount ? (
                      <span>
                        {t.sourceCount} source{t.sourceCount > 1 ? 's' : ''}
                      </span>
                    ) : null}
                    <span>{Number.isFinite(updated) ? fmtAgo(updated, now) : 'mise à jour inconnue'}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
