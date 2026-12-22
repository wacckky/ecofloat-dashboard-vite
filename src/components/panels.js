import { subscribe, getState } from '../store/store.js';
import { $, set } from '../utils/dom.js';
import { boatView, detectionKind, fmtAge } from '../utils/views.js';
import { DETECTION_FETCH } from '../config/constants.js';

// GPS record with a real position (0,0 = no fix). Used by main.js, the maps and the Mission page.
export const hasFix = (g) => !!g && Number.isFinite(Number(g.latitude)) && Number(g.latitude) !== 0 && Number(g.longitude) !== 0;

// The three facts on the homepage.
function render() {
  const s = getState(), v = boatView(s);
  set('statBoat', v.live ? 'Online' : s.connection === 'online' && s.deviceStatus === 'offline' ? 'Offline' : '--');
  set('statBoatL', v.live ? 'Boat' : v.text === 'Boat offline' ? 'Boat' : v.text);
  const h = s.history;      // loaded once from the server, then live items are added
  set('statTotal', h ? `${h.litter}${h.full ? '+' : ''}` : '--');
  set('statTotalL', h?.full ? `Litter items in the latest ${DETECTION_FETCH} records` : 'Litter items counted');
  set('statSeen', s.lastSeen ? (v.live ? 'Now' : `${fmtAge(Date.now() - s.lastSeen)} ago`) : '--');
}
export const countHistory = (list) => ({ litter: list.filter((d) => detectionKind(d.label) === 'litter').length, full: list.length >= DETECTION_FETCH });

export function initPanels() {
  if (!$('statBoat')) return;
  subscribe((s, keys) => { if (keys.some((k) => ['connection', 'deviceStatus', 'history'].includes(k))) render(); });
  setInterval(render, 5000);
  render();
}
