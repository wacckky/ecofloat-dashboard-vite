// Front sonar + obstacle avoidance panel (telemetry/obstacle, contract v0.3).
// Shows left/right distance, whether the ESP32 is blocking forward thrust, and what the
// boat is doing about it (avoiding, waiting, blocked). Read-only: no commands here.
import { subscribe, getState } from '../store/store.js';
import { $, set } from '../utils/dom.js';
import { escapeHtml } from '../utils/format.js';
import { OBSTACLE as O } from '../config/constants.js';

let uid = 0;

export function obstacleView(o, at, now = Date.now()) {
  // -> { ok, left, right, leftTone, rightTone, banner, tone, detail }
  if (!o || now - at > O.staleMs || o.sonar_ok === false) {
    return { ok: false, left: '--', right: '--', leftTone: '', rightTone: '', tone: 'muted',
      banner: 'Sonar: no data', detail: 'No distances from the boat (old firmware, sensor cable, or boat offline).' };
  }
  const stop = o.stop_cm ?? 70, avoid = o.avoid_cm ?? 200;
  const fmt = (v) => (v == null ? 'clear' : `${v} cm`);
  const tone = (v) => (v == null ? 'ok' : v < stop ? 'danger' : v < avoid ? 'warn' : 'ok');
  const st = O.states[o.state] || O.states.CLEAR;
  let banner = st.text, t = st.tone;
  if (o.guard && o.state === 'CLEAR') { banner = 'Obstacle ahead: forward blocked'; t = 'danger'; }
  let detail = o.reason || '';
  if (o.state === 'WAIT' && o.wait_s != null) detail = `${detail} (${Math.round(o.wait_s)} s)`;
  if (o.state === 'CLEAR' && !o.guard) detail = o.task ? `Mode: ${o.mode === 'wait' || o.task === 'hold' ? 'stop and wait' : 'avoid'}` : '';
  return { ok: true, left: fmt(o.left_cm), right: fmt(o.right_cm), leftTone: tone(o.left_cm),
    rightTone: tone(o.right_cm), banner, tone: t, detail };
}

export function mountObstaclePanel(slot, { compact = false } = {}) {
  const id = `obs${uid++}`;
  const html = compact ? `
    <div class="stats-card eco-live" id="${id}">
      <span class="card-icon">📶</span><div class="card-label">Front sonar</div>
      <div class="stat-row">
        <div class="stat-box"><label>Left</label><div class="val" id="${id}L">--</div></div>
        <div class="stat-box"><label>Right</label><div class="val" id="${id}R">--</div></div>
      </div>
      <div class="obs-banner" id="${id}B">--</div>
      <div class="eco-sub" id="${id}D">&nbsp;</div>
    </div>` : `
    <div class="panel-card" id="${id}">
      <div class="panel-title">Front sonar / obstacles <div class="panel-title-dot"></div></div>
      <div class="obs-grid">
        <div><label>Left</label><b id="${id}L">--</b></div>
        <div><label>Right</label><b id="${id}R">--</b></div>
      </div>
      <div class="obs-banner" id="${id}B">--</div>
      <div class="obs-detail" id="${id}D"></div>
    </div>`;
  slot.insertAdjacentHTML('beforeend', html);
  const render = () => {
    const s = getState();
    const v = obstacleView(s.obstacle, s.obstacleAt);
    set(`${id}L`, v.left); set(`${id}R`, v.right);
    $(`${id}L`).className = compact ? `val ${v.leftTone}` : `obs-val ${v.leftTone}`;
    $(`${id}R`).className = compact ? `val ${v.rightTone}` : `obs-val ${v.rightTone}`;
    set(`${id}B`, v.banner);
    $(`${id}B`).className = `obs-banner ${v.tone}`;
    $(`${id}D`).innerHTML = v.detail ? escapeHtml(v.detail) : '&nbsp;';
  };
  subscribe((s, keys) => { if (keys.includes('obstacle') || keys.includes('connection')) render(); });
  setInterval(render, 2000);            // so a silent sonar turns into "no data"
  render();
}
