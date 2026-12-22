import L from 'leaflet';
import { api } from '../services/api.js';
import { $, set } from '../utils/dom.js';
import { DETECTION_FETCH, GPS_FETCH, MAP_DEFAULT_CENTER, TILES } from '../config/constants.js';
import { escapeHtml, fmtCoord } from '../utils/format.js';
import { detectionKind, fmtAge } from '../utils/views.js';
import { bars, distanceM, inRange, rangeStart, timeOf } from '../utils/history.js';
import { detectionDot } from '../components/live-map.js';
import { hasFix } from '../components/panels.js';

const ROWS = 30;
let range = 'today', cache = null, busy = 0, map, dots;

function status(text, retry = false) {
  $('anStatus').hidden = !text;
  set('anStatusT', text || '');
  $('anRetry').hidden = !retry;
}

function renderMap(data) {
  if (!map) {
    map = L.map('heatmap').setView(MAP_DEFAULT_CENTER, 15);
    L.tileLayer(TILES.street.url, { attribution: TILES.street.attribution, maxNativeZoom: TILES.street.maxNativeZoom, maxZoom: 21 }).addTo(map);
    dots = L.layerGroup().addTo(map);
  }
  map.invalidateSize();
  dots.clearLayers();
  const pts = data.filter(hasFix);
  pts.forEach((d) => detectionDot(d).bindPopup(`<b>${escapeHtml(d.label)}</b><br>${new Date(timeOf(d)).toLocaleString()}`).addTo(dots));
  if (pts.length) map.fitBounds(L.latLngBounds(pts.map((d) => [Number(d.latitude), Number(d.longitude)])).pad(0.2), { maxZoom: 19 });
}

function renderBars(data) {
  const b = bars(data, range), max = Math.max(0, ...b.map((x) => x.value));
  set('barTitle', range === 'today' ? 'Litter items per hour' : 'Litter items per day');
  set('barMax', max ? `highest: ${max}` : 'no litter in this period');
  const el = $('barChart');
  el.innerHTML = b.map((x) => `<div class="bar-wrap" title="${x.label}: ${x.value}"><div class="bar" style="height:${max ? (x.value / max) * 100 : 0}%"></div></div>`).join('');
  el.setAttribute('aria-label', `${$('barTitle').textContent}. ${b.filter((x) => x.value).map((x) => `${x.label}: ${x.value}`).join(', ') || 'none'}`);
  const at = range === 'today' ? [0, 6, 12, 18, 23] : range === '7days' ? [0, 3, 6] : [0, 10, 20, 29];
  $('barAxis').innerHTML = at.map((i) => `<span>${b[i].label}</span>`).join('');
}

function renderTable(data) {
  $('logTableBody').innerHTML = data.slice(0, ROWS).map((d) => `<tr><td>${new Date(timeOf(d)).toLocaleString()}</td>
    <td><span class="kind-badge kind-${detectionKind(d.label)}">${escapeHtml(d.label)}</span></td>
    <td>${((d.confidence || 0) * 100).toFixed(0)} %</td>
    ${hasFix(d) ? `<td>${fmtCoord(d.latitude)}</td><td>${fmtCoord(d.longitude)}</td>` : '<td colspan="2">no GPS position</td>'}</tr>`).join('')
    || '<tr><td colspan="5" class="empty-state">No detections in this period</td></tr>';
  set('logNote', data.length > ROWS ? `Showing the latest ${ROWS} of ${data.length}.` : '');
}

function render() {
  const { det, gps } = cache;
  const data = inRange(det, range).sort((a, b) => timeOf(b) - timeOf(a));
  const from = rangeStart(range), oldest = (l) => Math.min(...l.map(timeOf).filter(Number.isFinite));
  // the server sends only its newest records: say so when the period reaches further back than they do
  const cutDet = det.length >= DETECTION_FETCH && oldest(det) > from, cutGps = gps && gps.length >= GPS_FETCH && oldest(gps) > from;
  const litter = data.filter((d) => detectionKind(d.label) === 'litter');
  const other = data.length - litter.length;
  $('anBody').hidden = false;
  set('aTotal', `${litter.length}${cutDet ? '+' : ''}`);
  set('aTotalN', cutDet ? `only the latest ${DETECTION_FETCH} records are loaded` : other ? `plus ${other} vegetation or obstacle` : 'in this period');
  set('aDist', gps ? `${distanceM(inRange(gps, range))}${cutGps ? '+' : ''} m` : '--');
  set('aDistN', !gps ? 'could not load GPS history' : cutGps ? `approximate, from the latest ${GPS_FETCH} GPS points` : 'approximate, from GPS');
  set('aLast', litter.length ? `${fmtAge(Date.now() - timeOf(litter[0]))} ago` : '--');
  set('aLastN', litter.length ? new Date(timeOf(litter[0])).toLocaleString() : 'none in this period');
  renderMap(data);
  renderBars(data);
  renderTable(data);
}

export async function initAnalytics() {
  const me = ++busy;
  if (!cache) status('Loading… the server can take up to a minute to wake up.');
  const [d, g] = await Promise.allSettled([api.detections(DETECTION_FETCH), api.gpsHistory(GPS_FETCH)]);
  if (me !== busy) return;                                   // a newer request is already running
  if (d.status !== 'fulfilled' || !Array.isArray(d.value)) {
    status(cache ? 'Could not refresh. The numbers below are from the last successful load.' : 'Could not load the data. The server may be asleep or offline.', true);
    return;
  }
  cache = { det: d.value, gps: g.status === 'fulfilled' && Array.isArray(g.value) ? g.value : null };
  status('');
  render();
}

export function setRange(r) {
  range = r;
  document.querySelectorAll('[data-range]').forEach((b) => {
    b.classList.toggle('active', b.dataset.range === r);
    b.setAttribute('aria-pressed', String(b.dataset.range === r));
  });
  if (cache) render();
}
