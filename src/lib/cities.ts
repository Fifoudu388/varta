import L from 'leaflet';

/** Villes d'Ukraine affichées sur la carte (coordonnées du centre-ville, degrés décimaux). */
interface City {
  name: string;
  lat: number;
  lon: number;
  /** 1 = capitale, 2 = grande ville, 3 = ville régionale. */
  tier: 1 | 2 | 3;
  /** Zoom minimal d'affichage (la carte va de 5 à 11). */
  minZoom: number;
}

export const CITIES: City[] = [
  { name: 'Kyiv', lat: 50.4501, lon: 30.5234, tier: 1, minZoom: 0 },
  { name: 'Kharkiv', lat: 49.9935, lon: 36.2304, tier: 2, minZoom: 0 },
  { name: 'Odesa', lat: 46.4825, lon: 30.7233, tier: 2, minZoom: 0 },
  { name: 'Dnipro', lat: 48.4647, lon: 35.0462, tier: 2, minZoom: 0 },
  { name: 'Lviv', lat: 49.8397, lon: 24.0297, tier: 2, minZoom: 0 },
  { name: 'Zaporizhzhia', lat: 47.8388, lon: 35.1396, tier: 3, minZoom: 5.75 },
  { name: 'Kryvyi Rih', lat: 47.9105, lon: 33.3919, tier: 3, minZoom: 5.75 },
  { name: 'Mykolaiv', lat: 46.975, lon: 31.9946, tier: 3, minZoom: 5.75 },
  { name: 'Poltava', lat: 49.5883, lon: 34.5514, tier: 3, minZoom: 5.75 },
  { name: 'Tcherkassy', lat: 49.4444, lon: 32.0598, tier: 3, minZoom: 5.75 },
  { name: 'Tchernihiv', lat: 51.4982, lon: 31.2893, tier: 3, minZoom: 5.75 },
  { name: 'Soumy', lat: 50.9077, lon: 34.7981, tier: 3, minZoom: 5.75 },
  { name: 'Jytomyr', lat: 50.2547, lon: 28.6587, tier: 3, minZoom: 5.75 },
  { name: 'Vinnytsia', lat: 49.2331, lon: 28.4682, tier: 3, minZoom: 5.75 },
  { name: 'Khmelnytskyï', lat: 49.4223, lon: 26.9871, tier: 3, minZoom: 5.75 },
  { name: 'Rivne', lat: 50.6199, lon: 26.2516, tier: 3, minZoom: 5.75 },
  { name: 'Ternopil', lat: 49.5535, lon: 25.5948, tier: 3, minZoom: 5.75 },
  { name: 'Ivano-Frankivsk', lat: 48.9226, lon: 24.7097, tier: 3, minZoom: 5.75 },
  { name: 'Loutsk', lat: 50.7472, lon: 25.3424, tier: 3, minZoom: 5.75 },
  { name: 'Oujhorod', lat: 48.6208, lon: 22.2947, tier: 3, minZoom: 5.75 },
  { name: 'Kropyvnytskyï', lat: 48.5079, lon: 32.2597, tier: 3, minZoom: 5.75 },
  { name: 'Kherson', lat: 46.6354, lon: 32.6169, tier: 3, minZoom: 6.25 },
  { name: 'Donetsk', lat: 48.0159, lon: 37.8028, tier: 3, minZoom: 6 },
  { name: 'Luhansk', lat: 48.574, lon: 39.3078, tier: 3, minZoom: 6 },
  { name: 'Marioupol', lat: 47.0971, lon: 37.5433, tier: 3, minZoom: 6 },
  { name: 'Simferopol', lat: 44.9521, lon: 34.1024, tier: 3, minZoom: 5.75 },
  { name: 'Sébastopol', lat: 44.6166, lon: 33.5254, tier: 3, minZoom: 6.75 },
];

/**
 * Ajoute les noms de villes sur la carte, dans un panneau dédié sous les marqueurs
 * de menaces (z-index 560 < 600) et au-dessus des contours d'oblasts (400).
 * Chaque ville s'affiche à partir de son zoom minimal : la carte reste lisible
 * sur téléphone aux zooms par défaut.
 */
export function addCityLabels(map: L.Map): void {
  const pane = map.createPane('cityLabels');
  pane.style.zIndex = '560';
  pane.style.pointerEvents = 'none';

  const marks: Array<{ el: HTMLElement; minZoom: number }> = [];
  const applyZoom = () => {
    const z = map.getZoom();
    for (const m of marks) m.el.style.display = z >= m.minZoom ? '' : 'none';
  };
  for (const city of CITIES) {
    const icon = L.divIcon({
      className: 'city-mark',
      html: `<span class="city-lbl city-lbl-t${city.tier}"><i class="city-dot"></i>${city.name}</span>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    const marker = L.marker([city.lat, city.lon], {
      icon,
      pane: 'cityLabels',
      interactive: false,
      keyboard: false,
    }).addTo(map);
    // La carte n'est pas encore chargée à cet instant : l'icône existe après l'ajout réel.
    marker.on('add', () => {
      const el = marker.getElement();
      if (el) marks.push({ el, minZoom: city.minZoom });
      applyZoom();
    });
  }
  map.on('zoomend', applyZoom);
}
