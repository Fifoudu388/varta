import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { OBLAST_SHAPES } from '../data/oblasts-shapes';
import { shapesToGeoJson } from '../lib/polyline';
import type { OblastAlert, Threat } from '../types';
import { THREAT_META } from '../lib/threat-meta';
import { fmtAgo, fmtClock, headingLabel, translitUk } from '../lib/format';
import { oblastByUkName, regionNameFr } from '../data/oblasts';
import { threatTextsForTranslation, useTranslations, type TranslationMap } from '../hooks/useTranslations';
import { addCityLabels } from '../lib/cities';
import { EVENT_MARKER_MS, type LiveEvent } from '../lib/events';

// Fond de carte Esri « World Dark Gray Base » : gratuit, sans clé API (CARTO exige
// désormais une clé). Repli automatique sur OpenStreetMap (assombri en CSS) si Esri échoue.
const ESRI_TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_ATTR = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors';
const OSM_ATTR = '&copy; OpenStreetMap contributors';
const UKRAINE_BOUNDS = L.latLngBounds([44.25, 22.05], [52.45, 40.25]);
const OBLASTS_GEO = shapesToGeoJson(OBLAST_SHAPES, 3);

type PolyStyle = L.PathOptions;

const BASE_STYLE: PolyStyle = { color: '#7f95ba', weight: 1, opacity: 0.3, fillColor: '#7f95ba', fillOpacity: 0.035 };
const RED_STYLE: PolyStyle = { color: '#ff5d6c', weight: 1.5, opacity: 0.85, fillColor: '#ff2e43', fillOpacity: 0.17 };
const YELLOW_STYLE: PolyStyle = { color: '#ffbf3c', weight: 1.3, opacity: 0.75, fillColor: '#ffb020', fillOpacity: 0.1 };

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);
}

const CONF_FR: Record<string, string> = { high: 'élevée', medium: 'moyenne', low: 'faible' };

function markerHtml(t: Threat): string {
  const color = THREAT_META[t.type].color;
  const dir = t.heading !== null;
  const rot = dir ? Math.round(((t.heading as number) % 360 + 360) % 360) : 0;
  return (
    `<div class="tm ${dir ? 'tm-dir' : 'tm-dot'}" style="--c:${color};--rot:${rot}deg">` +
    `<span class="tm-halo"></span>` +
    (dir
      ? `<span class="tm-body"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 1.4 19.6 21.6 12 16.9 4.4 21.6Z" fill="var(--c)" stroke="rgba(5,9,16,.9)" stroke-width="1.5" stroke-linejoin="round"/></svg></span>`
      : `<span class="tm-body"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="6.6" fill="var(--c)" stroke="rgba(5,9,16,.9)" stroke-width="2.2"/><circle cx="12" cy="12" r="2" fill="rgba(5,9,16,.85)"/></svg></span>`) +
    (t.count > 1 ? `<span class="tm-count">${t.count}</span>` : '') +
    `</div>`
  );
}

function iconFor(t: Threat): L.DivIcon {
  return L.divIcon({ className: 'varta-marker', html: markerHtml(t), iconSize: [46, 46], iconAnchor: [23, 23] });
}

function regionFrOf(region: string | undefined, tr: TranslationMap): string | undefined {
  if (!region) return undefined;
  if (oblastByUkName(region)) return regionNameFr(region, translitUk);
  return tr[region] ?? translitUk(region);
}

function placeFrOf(t: Threat, tr: TranslationMap): string {
  const region = regionFrOf(t.region, tr);
  const district = t.district ? translitUk(t.district) : undefined;
  const locality = t.locality ? translitUk(t.locality) : undefined;
  return [region, district, locality].filter(Boolean).join(' · ') || 'Zone non précisée';
}

function popupHtml(t: Threat, tr: TranslationMap): string {
  const meta = THREAT_META[t.type];
  const now = Date.now();
  const place = placeFrOf(t, tr);
  const titleFr = t.title ? tr[t.title] : undefined;
  const explFr = t.explanationShort ? tr[t.explanationShort] : undefined;
  const updated = Date.parse(t.updatedAt);
  const cap = t.heading !== null ? headingLabel(t.heading) : null;
  const conf = t.confidenceLevel ? CONF_FR[t.confidenceLevel] ?? t.confidenceLevel : null;
  const rows: string[] = [];
  rows.push(`<div class="vp-row"><span>Type</span><b><i class="vp-dot" style="background:${meta.color}"></i>${esc(meta.label)}</b></div>`);
  rows.push(`<div class="vp-row"><span>Quantité</span><b>${t.count}</b></div>`);
  rows.push(`<div class="vp-row"><span>Zone</span><b>${esc(place)}</b></div>`);
  if (t.title) {
    rows.push(
      `<div class="vp-row vp-row-v"><span>Signal</span><b>${esc(titleFr ?? t.title)}</b>` +
        (titleFr ? `<i class="vp-orig" lang="uk">${esc(t.title)}</i>` : '') +
        `</div>`,
    );
  }
  if (t.explanationShort) {
    rows.push(
      `<div class="vp-row vp-row-v"><span>Précision</span><b>${esc(explFr ?? t.explanationShort)}</b>` +
        (explFr ? `<i class="vp-orig" lang="uk">${esc(t.explanationShort)}</i>` : '') +
        `</div>`,
    );
  }
  if (cap) rows.push(`<div class="vp-row"><span>Cap</span><b>${esc(cap.cardinal)} · ${cap.degrees}°</b></div>`);
  if (conf) rows.push(`<div class="vp-row"><span>Confiance</span><b>${esc(conf)}${t.sourceCount ? ` · ${t.sourceCount} source${t.sourceCount > 1 ? 's' : ''}` : ''}</b></div>`);
  rows.push(
    `<div class="vp-row"><span>Mise à jour</span><b>${Number.isFinite(updated) ? `${fmtClock(updated, true)} · ${fmtAgo(updated, now)}` : '—'}</b></div>`,
  );
  if (t.sea) rows.push(`<div class="vp-row"><span>Milieu</span><b>Mer / littoral</b></div>`);
  return (
    `<div class="vp"><div class="vp-head"><i class="vp-dot" style="background:${meta.color}"></i>${esc(meta.label)}</div>` +
    `<div class="vp-rows">${rows.join('')}</div></div>`
  );
}

/* ---------- Explosions et interceptions : marqueurs et animations ---------- */

function evPinHtml(e: LiveEvent, lifeMs: number): string {
  const glyph =
    e.kind === 'explosion'
      ? '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 1.8 14.5 8.4 21.4 6l-3.7 6.1L23 15.2l-7 .8 1.2 7-5.2-4.8-5.2 4.8 1.2-7-7-.8 5.3-3.1L2.6 6l6.9 2.4z" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M13.6 1.8 4.2 13.4h6.3L9.4 22.2 20 9.9h-6.4z" fill="currentColor"/></svg>';
  const count = e.sources > 1 ? `<span class="ev-pin-count">${e.sources}</span>` : '';
  return `<div class="ev-pin ev-pin-${e.kind}" style="--life:${Math.max(1000, Math.round(lifeMs))}ms">${glyph}${count}</div>`;
}

function fxHtml(kind: LiveEvent['kind']): string {
  if (kind === 'explosion') {
    return '<div class="ev-fx ev-fx-explosion"><span class="fx-ring"></span><span class="fx-ring fx-ring-2"></span><span class="fx-core"></span></div>';
  }
  return '<div class="ev-fx ev-fx-interception"><span class="fx-ring"></span><span class="fx-bolt"></span><span class="fx-glint"></span></div>';
}

function evTooltipHtml(e: LiveEvent, tr: TranslationMap): string {
  const kind = e.kind === 'explosion' ? 'Explosion' : 'Interception';
  const approx = e.approx
    ? '<span class="ev-tip-approx">≈ Centre de l\'oblast — position approximative</span>'
    : '';
  const fr = tr[e.text];
  const textHtml = fr
    ? `<span class="ev-tip-text">${esc(fr)}</span><span class="ev-tip-orig" lang="uk">${esc(e.text)}</span>`
    : `<span class="ev-tip-text">${esc(e.text)}</span>`;
  return (
    `<div class="ev-tip-in"><b>${kind} · ${esc(e.place)}</b>${approx}` +
    `<span class="ev-tip-time">${fmtClock(e.at, true)} · ${e.sources} message${e.sources > 1 ? 's' : ''} regroupé${e.sources > 1 ? 's' : ''}</span>` +
    textHtml +
    `</div>`
  );
}

function trailPoints(t: Threat): L.LatLngExpression[] | null {
  if (!t.trail || t.trail.length < 2) return null;
  const pts: L.LatLngExpression[] = t.trail.map((p) => [p.lat, p.lon]);
  pts.push([t.lat, t.lon]);
  return pts;
}

interface MarkerEntry {
  marker: L.Marker;
  sig: string;
  trail: L.Polyline | null;
  ring: L.Circle | null;
}

export function MapView({
  threats,
  alerts,
  events,
  fxOn,
}: {
  threats: Threat[];
  alerts: OblastAlert[];
  events: LiveEvent[];
  fxOn: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const polysRef = useRef<Map<string, L.Path>>(new Map());
  const markersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const eventsRef = useRef<Map<string, { marker: L.Marker; sig: string; event: LiveEvent }>>(new Map());
  const fxDoneRef = useRef<Set<string>>(new Set());
  const fxTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  // Traduction à la demande des textes Neptun (messages et champs des menaces).
  const tr = useTranslations([...events.map((e) => e.text), ...threatTextsForTranslation(threats)]);
  const trRef = useRef(tr);
  trRef.current = tr;

  // Initialisation unique de la carte.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 5,
      maxZoom: 11,
      preferCanvas: true,
      zoomSnap: 0.25,
      wheelPxPerZoomLevel: 140,
      worldCopyJump: false,
      maxBounds: L.latLngBounds([34, 8], [62, 55]),
      maxBoundsViscosity: 0.6,
    });
    mapRef.current = map;

    // Panneaux des événements : marqueurs sous les menaces (600), animations au-dessus des villes (560).
    const evPane = map.createPane('eventsPane');
    evPane.style.zIndex = '575';
    const fxPane = map.createPane('eventsFx');
    fxPane.style.zIndex = '590';
    fxPane.style.pointerEvents = 'none';

    const attribution = L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);
    attribution.addAttribution(ESRI_ATTR);

    let tileErrors = 0;
    let fallbackUsed = false;
    const baseLayer = L.tileLayer(ESRI_TILE_URL, { maxZoom: 11, minZoom: 3, className: 'varta-tiles' });
    baseLayer.on('tileerror', () => {
      tileErrors++;
      if (tileErrors >= 5 && !fallbackUsed) {
        fallbackUsed = true;
        baseLayer.remove();
        attribution.removeAttribution(ESRI_ATTR);
        attribution.addAttribution(OSM_ATTR);
        L.tileLayer(OSM_TILE_URL, { maxZoom: 11, minZoom: 3, className: 'varta-tiles-osm' }).addTo(map);
      }
    });
    baseLayer.addTo(map);

    L.control.zoom({ position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);

    const geo = L.geoJSON(OBLASTS_GEO, {
      style: () => ({ ...BASE_STYLE }),
      interactive: false,
    }).addTo(map);
    geo.eachLayer((layer) => {
      const feat = (layer as L.Path & { feature?: { properties?: { iso?: string } } }).feature;
      const iso = feat?.properties?.iso;
      if (iso && layer instanceof L.Path) polysRef.current.set(iso, layer);
    });

    // Noms des villes : panneau dédié, sous les marqueurs de menaces.
    addCityLabels(map);

    // Vue de départ immédiate : la carte est chargée tout de suite, même si l'onglet
    // est en arrière-plan (ResizeObserver et requestAnimationFrame y sont gelés).
    map.setView([48.45, 31.2], 5, { animate: false });

    // Cadrage précis sur l'Ukraine dès que la taille réelle du conteneur est connue.
    let fitted = false;
    const fitToUkraine = () => {
      if (fitted || el.clientWidth < 60 || el.clientHeight < 60) return;
      fitted = true;
      map.invalidateSize({ animate: false });
      map.fitBounds(UKRAINE_BOUNDS, { paddingTopLeft: [6, 6], paddingBottomRight: [6, 34], animate: false });
    };
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      fitToUkraine();
    });
    ro.observe(el);
    fitToUkraine();
    window.addEventListener('resize', fitToUkraine);
    document.addEventListener('visibilitychange', fitToUkraine);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fitToUkraine);
      document.removeEventListener('visibilitychange', fitToUkraine);
      for (const entry of markersRef.current.values()) {
        entry.trail?.remove();
        entry.ring?.remove();
      }
      markersRef.current.clear();
      for (const entry of eventsRef.current.values()) entry.marker.remove();
      eventsRef.current.clear();
      for (const timer of fxTimersRef.current) clearTimeout(timer);
      fxTimersRef.current = [];
      fxDoneRef.current.clear();
      polysRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Explosions / interceptions : marqueur discret qui s'efface après ~25 minutes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const now = Date.now();
    const seen = new Set<string>();
    for (const e of events) {
      if (!e.placed) continue;
      const life = e.at + EVENT_MARKER_MS - now;
      if (life <= 0) continue;
      seen.add(e.id);
      const sig = `${e.kind}|${e.sources}|${e.place}`;
      let entry = eventsRef.current.get(e.id);
      if (!entry) {
        const marker = L.marker([e.lat, e.lon], {
          icon: L.divIcon({ className: 'ev-pin-icon', html: evPinHtml(e, life), iconSize: [26, 26], iconAnchor: [13, 13] }),
          pane: 'eventsPane',
          keyboard: false,
          riseOnHover: true,
          title: `${e.kind === 'explosion' ? 'Explosion' : 'Interception'} — ${e.place}`,
        });
        marker.bindTooltip(evTooltipHtml(e, trRef.current), { direction: 'top', offset: [0, -13], opacity: 1, className: 'ev-tip' });
        marker.addTo(map);
        entry = { marker, sig, event: e };
        eventsRef.current.set(e.id, entry);
      } else {
        entry.event = e;
        if (entry.sig !== sig) {
          const el = entry.marker.getElement();
          if (el) el.innerHTML = evPinHtml(e, life);
          entry.marker.setLatLng([e.lat, e.lon]);
          entry.marker.setTooltipContent(evTooltipHtml(e, trRef.current));
          entry.sig = sig;
        }
      }
    }
    for (const [id, entry] of eventsRef.current) {
      if (seen.has(id)) continue;
      entry.marker.remove();
      eventsRef.current.delete(id);
    }
  }, [events]);

  // Traductions arrivées : mettre à jour le texte des infobulles des événements.
  useEffect(() => {
    for (const entry of eventsRef.current.values()) {
      entry.marker.setTooltipContent(evTooltipHtml(entry.event, tr));
    }
  }, [tr]);

  // Animation d'explosion / d'interception pour chaque nouvel événement récent.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const now = Date.now();
    const pending: LiveEvent[] = [];
    for (const e of events) {
      if (!e.placed || !e.fresh || fxDoneRef.current.has(e.id)) continue;
      fxDoneRef.current.add(e.id);
      if (fxOn && now - e.at < 5 * 60_000) pending.push(e);
    }
    if (pending.length === 0) return;
    pending.sort((a, b) => b.at - a.at);
    pending.slice(0, 6).forEach((e, i) => {
      const timer = setTimeout(() => {
        const fx = L.marker([e.lat, e.lon], {
          icon: L.divIcon({ className: 'ev-fx-icon', html: fxHtml(e.kind), iconSize: [150, 150], iconAnchor: [75, 75] }),
          pane: 'eventsFx',
          interactive: false,
          keyboard: false,
        }).addTo(map);
        fxTimersRef.current.push(setTimeout(() => fx.remove(), 3200));
      }, i * 450);
      fxTimersRef.current.push(timer);
    });
  }, [events, fxOn]);

  // Couleur des oblasts selon les alertes actives.
  useEffect(() => {
    const byIso = new Map(alerts.map((a) => [a.iso, a.level]));
    for (const [iso, path] of polysRef.current) {
      const level = byIso.get(iso);
      path.setStyle(level === 'red' ? RED_STYLE : level === 'yellow' ? YELLOW_STYLE : BASE_STYLE);
    }
  }, [alerts]);

  // Pistes : mise à jour en place (pas de recréation → pas de clignotement).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const seen = new Set<string>();

    for (const t of threats) {
      seen.add(t.id);
      let entry = markersRef.current.get(t.id);
      const color = THREAT_META[t.type].color;
      const sig = `${t.type}|${t.count}|${t.heading === null ? 'n' : Math.round(t.heading)}`;

      if (!entry) {
        const marker = L.marker([t.lat, t.lon], {
          icon: iconFor(t),
          keyboard: false,
          riseOnHover: true,
          title: THREAT_META[t.type].labelOne,
        });
        marker.bindPopup(popupHtml(t, trRef.current), { className: 'varta-popup', closeButton: true, maxWidth: 280, minWidth: 220, autoPanPadding: [24, 24] });
        marker.on('click', () => {
          marker.setPopupContent(popupHtml(t, trRef.current));
        });
        marker.addTo(map);
        const el = marker.getElement();
        if (el) {
          el.classList.add('is-fresh');
          window.setTimeout(() => el.classList.remove('is-fresh'), 1600);
        }
        entry = { marker, sig, trail: null, ring: null };
        markersRef.current.set(t.id, entry);
      } else {
        const cur = entry.marker.getLatLng();
        if (Math.abs(cur.lat - t.lat) > 1e-6 || Math.abs(cur.lng - t.lon) > 1e-6) {
          entry.marker.setLatLng([t.lat, t.lon]);
        }
        if (entry.sig !== sig) {
          entry.marker.setIcon(iconFor(t));
          entry.sig = sig;
        }
        if (entry.marker.isPopupOpen()) entry.marker.setPopupContent(popupHtml(t, trRef.current));
      }

      // Trace du parcours.
      const pts = trailPoints(t);
      if (pts) {
        if (!entry.trail) {
          entry.trail = L.polyline(pts, { color, weight: 1.6, opacity: 0.42, interactive: false, lineCap: 'round' }).addTo(map);
        } else {
          entry.trail.setLatLngs(pts);
        }
      } else if (entry.trail) {
        entry.trail.remove();
        entry.trail = null;
      }

      // Cercle d'incertitude pour les positions approximatives.
      const showRing = !!t.uncertaintyKm && t.uncertaintyKm >= 8 && t.positionQuality !== undefined && t.positionQuality !== 'confirmed';
      if (showRing) {
        const radius = (t.uncertaintyKm as number) * 1000;
        if (!entry.ring) {
          entry.ring = L.circle([t.lat, t.lon], {
            radius,
            color,
            weight: 1,
            opacity: 0.3,
            fillColor: color,
            fillOpacity: 0.05,
            dashArray: '2 7',
            interactive: false,
          }).addTo(map);
        } else {
          entry.ring.setLatLng([t.lat, t.lon]);
          entry.ring.setRadius(radius);
        }
      } else if (entry.ring) {
        entry.ring.remove();
        entry.ring = null;
      }
    }

    // Retire les pistes disparues.
    for (const [id, entry] of markersRef.current) {
      if (seen.has(id)) continue;
      entry.marker.remove();
      entry.trail?.remove();
      entry.ring?.remove();
      markersRef.current.delete(id);
    }
  }, [threats, tr]);

  return <div ref={containerRef} className="map-canvas" role="application" aria-label="Carte des menaces aériennes au-dessus de l'Ukraine" />;
}

/** Résumé textuel accessible de la couche alerte (pour les lecteurs d'écran). */
export function alertsAriaSummary(alerts: OblastAlert[]): string {
  const red = alerts.filter((a) => a.level === 'red').length;
  const yellow = alerts.filter((a) => a.level === 'yellow').length;
  const parts: string[] = [];
  if (red) parts.push(`${red} oblast${red > 1 ? 's' : ''} en alerte rouge`);
  if (yellow) parts.push(`${yellow} oblast${yellow > 1 ? 's' : ''} en alerte jaune`);
  if (parts.length === 0) return 'Aucune alerte aérienne active.';
  return parts.join(', ') + '.';
}
