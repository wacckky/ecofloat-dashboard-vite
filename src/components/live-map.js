import L from 'leaflet';
import { subscribe, getState, keyOf } from '../store/store.js';
import { MAP_DEFAULT_CENTER, MAP_DEFAULT_ZOOM, TILES } from '../config/constants.js';
import { escapeHtml, fmtTime } from '../utils/format.js';
import { detectionKind } from '../utils/views.js';
import { hasFix } from './panels.js';

const ARROW = '<div class="drone-arrow no-heading"><svg viewBox="0 0 36 36"><path d="M18 3 L29 31 L18 25 L7 31 Z" fill="#00c8b4" stroke="#020b12" stroke-width="2" stroke-linejoin="round"/></svg></div>';
const droneIcon = () => L.divIcon({ html: ARROW, iconSize: [36, 36], iconAnchor: [18, 18], className: '' });
export const KIND_COLOR = { litter: '#f59e0b', vegetation: '#22c55e', obstacle: '#ef4444' };
export const detectionDot = (d) => L.circleMarker([Number(d.latitude), Number(d.longitude)],
  { radius: 5, weight: 1, color: '#020b12', fillColor: KIND_COLOR[detectionKind(d.label)], fillOpacity: 0.9 });

// defaultLayer: 'street' (OpenStreetMap) or 'imagery' (Esri satellite); both are always selectable top-right.
export function createLiveMap(containerId, { defaultLayer = 'street' } = {}) {
  let map, drone, line, followBtn, follow = true, rotation = 0;
  const markers = new Map();               // detection key -> marker (prevents duplicates)

  function setHeading(g) {
    const el = drone?.getElement()?.firstElementChild;
    if (!el) return;
    const h = Number(g?.heading);
    const valid = g && g.heading != null && g.heading_valid !== false && Number.isFinite(h);
    el.classList.toggle('no-heading', !valid);
    if (!valid) return;
    rotation += ((h - rotation) % 360 + 540) % 360 - 180;   // shortest turn
    el.style.transform = `rotate(${rotation}deg)`;
  }

  function setFollow(on) {
    follow = on;
    followBtn.textContent = on ? 'Following boat' : 'Follow boat';
    followBtn.setAttribute('aria-pressed', String(on));
    if (on && hasFix(getState().gps)) map.panTo(drone.getLatLng());
  }

  function render(s, keys) {
    if (!map) return;
    if (keys.includes('gps')) setHeading(s.gps);
    if (keys.includes('gps') && hasFix(s.gps)) {
      const pos = [Number(s.gps.latitude), Number(s.gps.longitude)];
      drone.setLatLng(pos).setOpacity(1);
      if (follow) map.panTo(pos);
    }
    if (keys.includes('path')) line.setLatLngs(s.path);
    if (keys.includes('detections')) {
      for (const d of s.detections) {
        const k = keyOf(d);
        if (markers.has(k) || !hasFix(d)) continue;      // 0,0 = counted without a GPS position
        markers.set(k, detectionDot(d)
          .bindPopup(`<b>${escapeHtml(d.label)}</b><br>Confidence: ${((d.confidence || 0) * 100).toFixed(0)} %<br>${fmtTime(d.timestamp)}`)
          .addTo(map));
      }
    }
  }

  // Call when the page is shown (the container must be visible to get a size)
  function ensure() {
    if (map) { map.invalidateSize(); return; }
    if (!document.getElementById(containerId)) return;
    map = L.map(containerId).setView(MAP_DEFAULT_CENTER, MAP_DEFAULT_ZOOM);
    const layers = {
      imagery: L.tileLayer(TILES.imagery.url, { attribution: TILES.imagery.attribution,
        maxNativeZoom: TILES.imagery.maxNativeZoom, maxZoom: 21 }),
      street: L.tileLayer(TILES.street.url, { attribution: TILES.street.attribution,
        maxNativeZoom: TILES.street.maxNativeZoom, maxZoom: 21 }),
    };
    (layers[defaultLayer] || layers.street).addTo(map);
    L.control.layers({ 'Satellite (Esri)': layers.imagery, 'Street map (OSM)': layers.street }, null,
      { position: 'topright' }).addTo(map);
    const Follow = L.Control.extend({ options: { position: 'topleft' }, onAdd() {
      followBtn = L.DomUtil.create('button', 'map-follow');
      followBtn.type = 'button';
      L.DomEvent.disableClickPropagation(followBtn);
      followBtn.addEventListener('click', () => setFollow(!follow));
      return followBtn;
    } });
    new Follow().addTo(map);
    // hidden until the first real position, so the boat never appears at the default place
    drone = L.marker(MAP_DEFAULT_CENTER, { icon: droneIcon(), zIndexOffset: 1000, opacity: 0 }).addTo(map).bindPopup('<b>EcoFloat 01</b>');
    line = L.polyline([], { color: '#00c8b4', weight: 2, opacity: 0.7, dashArray: '6,4' }).addTo(map);
    map.on('dragstart', () => setFollow(false));         // the user is looking around: stop re-centring
    setFollow(true);
    render(getState(), ['gps', 'path', 'detections']);
  }

  return { ensure, init: () => subscribe(render) };
}
