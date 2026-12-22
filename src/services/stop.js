// Emergency Stop with feedback. Sending is unchanged (commands.js); this adds what the operator sees:
//   notsent      no connection, nothing left this browser
//   sending      sent, waiting for the server's reply
//   failed       the server could not pass it on
//   sent         the server passed it on, waiting for the boat
//   confirmed    the boat reports 0 % on both thrusters (its own command, not a measurement of the propellers)
//   unconfirmed  no such report within 5 s
import { onMessage } from './websocket.js';
import { getState, setState } from '../store/store.js';
import { WS_MESSAGE } from '../config/constants.js';
import { thrustPct } from '../utils/views.js';
import { emergencyStop } from './commands.js';

export const STOP_CONFIRM_MS = 5000;
const SETTLE_MS = 700;                        // ignore reports the boat sent before it could react
const RUNNING = ['NAVIGATE', 'RETURN_HOME', 'HEADING_HOLD'];
let timer = null;
const put = (phase, extra = {}) => setState({ stop: { ...getState().stop, phase, ...extra } });
const waiting = () => ['sending', 'sent'].includes(getState().stop.phase);

/** True when a thrust report proves the boat obeyed: late enough, both sides 0, no mission still running. */
export function confirmsStop({ at, motorsAt, left, right, missionState }) {
  return motorsAt - at >= SETTLE_MS && thrustPct(left) === 0 && thrustPct(right) === 0 && !RUNNING.includes(missionState);
}

export function pressStop() {
  clearTimeout(timer);
  document.dispatchEvent(new CustomEvent('ecofloat:stop'));      // Manual page resets its controls
  const ok = emergencyStop();
  put(ok ? 'sending' : 'notsent', { at: Date.now() });
  if (ok) timer = setTimeout(() => { if (waiting()) put('unconfirmed'); }, STOP_CONFIRM_MS);
}
export const dismissStop = () => { clearTimeout(timer); put('idle'); };

export function initStop() {
  onMessage('command_result', (d) => {
    if (d?.command !== 'stop' || getState().stop.phase !== 'sending') return;
    if (d.ok === false) { clearTimeout(timer); put('failed'); } else put('sent');
  });
  onMessage(WS_MESSAGE.MOTORS, (m) => {
    const s = getState();
    if (!waiting()) return;
    if (!confirmsStop({ at: s.stop.at, motorsAt: Date.now(), left: m?.motor_left_throttle, right: m?.motor_right_throttle,
      missionState: s.mission?.state })) return;
    clearTimeout(timer);
    put('confirmed');
    timer = setTimeout(() => { if (getState().stop.phase === 'confirmed') put('idle'); }, 6000);
  });
}
