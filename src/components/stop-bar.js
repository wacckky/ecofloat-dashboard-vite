// The one Emergency Stop button: in the header on wide screens, along the bottom on phones.
// Shown on the pages where the boat is watched or driven. It never asks for confirmation.
import { subscribe, getState } from '../store/store.js';
import { $ } from '../utils/dom.js';
import { pressStop, dismissStop } from '../services/stop.js';

const PAGES = ['ecofloat', 'manual', 'mission'];
const MSG = {
  notsent: ['bad', 'NOT SENT: no connection', 'The boat did not get this stop. Use the rope or the main switch.'],
  sending: ['warn', 'Sending stop…', ''],
  failed: ['bad', 'NOT SENT: the server cannot reach the boat', 'Use the rope or the main switch.'],
  sent: ['warn', 'Stop sent', 'Waiting for the boat to confirm…'],
  confirmed: ['good', 'Stopped', 'The boat reports 0 % on both thrusters.'],
  unconfirmed: ['bad', 'NOT CONFIRMED', 'The boat has not reported a stop. Press again, or use the rope or the main switch.'],
};

export const showStopBar = (page) => document.body.classList.toggle('has-stop', PAGES.includes(page));

export function mountStopBar() {
  document.body.insertAdjacentHTML('beforeend', `
    <div id="stopBar"><button id="stopBtn" type="button">EMERGENCY STOP</button></div>
    <div id="stopMsg" role="alert" hidden><div><b id="stopMsgT"></b><span id="stopMsgD"></span></div>
      <button id="stopMsgX" type="button" aria-label="Close message">✕</button></div>`);
  // pointerdown = no wait for the finger to lift; click covers the keyboard
  let byPointer = 0;
  $('stopBtn').addEventListener('pointerdown', (e) => { if (e.button) return; byPointer = Date.now(); pressStop(); });
  $('stopBtn').addEventListener('click', () => { if (Date.now() - byPointer > 1000) pressStop(); });
  $('stopMsgX').addEventListener('click', dismissStop);
  const render = (s) => {
    const m = MSG[s.stop.phase], box = $('stopMsg');
    box.hidden = !m;
    if (!m) return;
    box.className = `stop-${m[0]}`;
    $('stopMsgT').textContent = m[1];
    $('stopMsgD').textContent = m[2];
  };
  subscribe((s, keys) => { if (keys.includes('stop')) render(s); });
  render(getState());
}
