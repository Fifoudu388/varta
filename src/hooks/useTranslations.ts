import { useEffect, useState } from 'react';
import type { Threat } from '../types';
import { oblastByUkName } from '../data/oblasts';
import {
  getCachedTranslation,
  needsTranslation,
  subscribeTranslations,
  translateText,
} from '../lib/translate';

export type TranslationMap = Record<string, string>;

/** Champs des menaces à traduire : title, explanationShort et region non reconnue.
 *  Les localités et districts ne sont pas traduits mot à mot (le service rendrait
 *  « Salé » pour Солоне) : ils restent en lettres latines (translittération). */
export function threatTextsForTranslation(threats: Threat[]): Array<string | null | undefined> {
  const out: Array<string | null | undefined> = [];
  for (const t of threats) {
    out.push(t.title, t.explanationShort);
    if (t.region && !oblastByUkName(t.region)) out.push(t.region);
  }
  return out;
}

function clean(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function uniqueTexts(inputs: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of inputs) {
    const t = clean(raw);
    if (!t || !needsTranslation(t) || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function cachedMap(texts: string[]): TranslationMap {
  const out: TranslationMap = {};
  for (const t of texts) {
    const fr = getCachedTranslation(t);
    if (fr) out[t] = fr;
  }
  return out;
}

function sameMap(a: TranslationMap, b: TranslationMap): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}

/**
 * Traduit à la demande les textes cyrilliques fournis et retourne { texte source → français }.
 * Ne bloque jamais le rendu : le texte d'origine reste affiché tant que la traduction
 * n'est pas arrivée (ou si elle échoue). Les résultats sont mis en cache localement.
 */
export function useTranslations(inputs: Array<string | null | undefined>): TranslationMap {
  const texts = uniqueTexts(inputs);
  const key = JSON.stringify(texts);
  const [map, setMap] = useState<TranslationMap>(() => cachedMap(texts));

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (!alive) return;
      const next = cachedMap(texts);
      setMap((prev) => (sameMap(prev, next) ? prev : next));
    };
    const unsubscribe = subscribeTranslations(refresh);
    refresh();
    for (const t of texts) {
      if (getCachedTranslation(t)) continue;
      void translateText(t).then(refresh);
    }
    return () => {
      alive = false;
      unsubscribe();
    };
    // `key` est la version sérialisée stable de `texts`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return map;
}
