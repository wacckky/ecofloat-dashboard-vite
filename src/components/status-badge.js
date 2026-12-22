import { subscribe, getState } from '../store/store.js';
import { $, set } from '../utils/dom.js';
import { boatView } from '../utils/views.js';

// Header: the boat's status first, the server link beside it. Changes are read out to screen readers.
let said = '';
function render() {
  const s = getState(), v = boatView(s);
  const dot = $('navDot');
  if (dot) dot.className = `status-dot ${v.tone}`;
  set('navStatus', v.text);
  set('navAge', s.connection === 'online' && v.live ? 'Server connected' : v.sub);
  const box = $('navStatusBox');
  if (box) box.title = `${v.text} · ${v.sub} · server ${s.connection === 'online' ? 'connected' : 'not connected'}`;
  if (v.text !== said) { said = v.text; set('srStatus', v.text); }
}
export function initStatusBadge() {
  subscribe((s, keys) => { if (keys.some((k) => ['connection', 'deviceStatus'].includes(k))) render(); });
  setInterval(render, 1000);
  render();
}
