import { subscribe } from '../store/store.js';
import { set } from '../utils/dom.js';
import { pathLengthMeters } from '../utils/format.js';

// GPS record with a real position (0,0 = no fix). Used by main.js, the maps and the Mission page.
export const hasFix = (g) => g && Number(g.latitude) !== 0 && Number(g.longitude) !== 0;

// The three numbers on the homepage. (The old Dashboard panels moved to the EcoFloat page.)
export function initPanels() {
  subscribe((s, keys) => {
    if (keys.includes('connection')) set('statUptime', s.connection === 'online' ? 'ONLINE' : 'OFFLINE');
    if (keys.includes('detections')) set('statTotal', s.detections.length);
    if (keys.includes('path')) set('statDist', `${Math.round(pathLengthMeters(s.path))}m`);
  });
}
