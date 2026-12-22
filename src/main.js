import 'leaflet/dist/leaflet.css';
import './styles/main.css';
import './styles/ecofloat.css';
import './styles/manual.css';
import './styles/mission.css';

import { connect, onMessage, onStatus } from './services/websocket.js';
import { loadInitialData } from './services/api.js';
import { WS_MESSAGE, MAX_DETECTIONS } from './config/constants.js';
import { setState, getState, addPathPoint, addDetection } from './store/store.js';
import { initDevice, seenFromRecord } from './services/device.js';
import { mountEcofloatPage } from './pages/ecofloat.js';
import { mountManualPage } from './pages/manual.js';
import { mountMissionPage } from './pages/mission.js';
import { initHeartbeat } from './services/heartbeat.js';
import { initRouter } from './pages/router.js';
import { mountApp } from './app/mount.js';
import { initEvents } from './app/events.js';
import { initStatusBadge } from './components/status-badge.js';
import { initPanels, hasFix, countHistory } from './components/panels.js';
import { detectionKind } from './utils/views.js';
import { initDetectionLog } from './components/detection-log.js';
import { installSafetyStops } from './services/commands.js';
import { initNavMenu } from './components/nav-menu.js';
import { initAuth } from './services/auth.js';
import { initStop } from './services/stop.js';
import { mountStopBar } from './components/stop-bar.js';

const ts = (x) => new Date(x.timestamp).getTime();
const sortAsc = (a) => (a.every((x) => x.timestamp) ? [...a].sort((x, y) => ts(x) - ts(y)) : [...a].reverse());
const sortDesc = (a) => (a.every((x) => x.timestamp) ? [...a].sort((x, y) => ts(y) - ts(x)) : [...a]);

async function hydrate() {
  const d = await loadInitialData();
  const patch = {};
  if (Array.isArray(d.gps) && d.gps.length) {
    const pts = sortAsc(d.gps).filter(hasFix);
    patch.path = pts.map((p) => [Number(p.latitude), Number(p.longitude)]);
    if (pts.length) patch.gps = pts[pts.length - 1];
  }
  if (Array.isArray(d.detections)) patch.history = countHistory(d.detections);
  if (Array.isArray(d.detections)) patch.detections = sortDesc(d.detections).slice(0, MAX_DETECTIONS);
  if (d.system?.status) patch.system = d.system;
  if (d.motors?.esc_status) patch.motors = d.motors;
  if (d.bin?.status) patch.bin = d.bin;
  const lastGps = Array.isArray(d.gps) && d.gps.length ? sortAsc(d.gps).at(-1) : null;
  const seen = Math.max(0, ...[lastGps, d.system].map(seenFromRecord).filter(Boolean));
  if (seen > (getState().lastSeen || 0)) patch.lastSeen = seen;
  if (d.system?.fsm_state && !getState().fsmState) patch.fsmState = d.system.fsm_state;
  setState(patch);
}

// Live messages -> store
onMessage(WS_MESSAGE.GPS, (d) => {
  setState({ gps: d });
  if (hasFix(d)) addPathPoint([Number(d.latitude), Number(d.longitude)]);
});
onMessage(WS_MESSAGE.SYSTEM, (d) => setState({ system: d, fsmState: d?.fsm_state || getState().fsmState }));
onMessage(WS_MESSAGE.FSM, (d) => setState({ fsmState: d?.to || '' }));
onMessage(WS_MESSAGE.MOTORS, (d) => setState({ motors: d }));
onMessage(WS_MESSAGE.BIN, (d) => setState({ bin: d }));
onMessage(WS_MESSAGE.DETECTION, (d) => {
  addDetection(d);
  const h = getState().history;
  if (h && detectionKind(d?.label) === 'litter') setState({ history: { ...h, litter: h.litter + 1 } });
});
onMessage(WS_MESSAGE.MISSION, (d) => setState({ mission: d, fsmState: d?.state || getState().fsmState }));
onMessage(WS_MESSAGE.MISSION_PLAN, (d) => setState({ missionPlanAck: d }));
onMessage(WS_MESSAGE.MISSION_RESULT, (d) => setState({ missionResult: d }));
onMessage(WS_MESSAGE.OBSTACLE, (d) => setState({ obstacle: d, obstacleAt: Date.now() }));
onStatus((s) => { setState({ connection: s }); if (s === 'online') hydrate(); });

// Motors stop when the tab is hidden, loses focus or closes (protects Manual driving; was in the old Dashboard pad)
installSafetyStops();
mountApp(); initNavMenu(); initStop(); mountStopBar(); mountEcofloatPage(); mountManualPage(); mountMissionPage(); initEvents(); initDevice(); initHeartbeat(); initAuth();
initStatusBadge(); initPanels(); initDetectionLog();
initRouter();
connect();
