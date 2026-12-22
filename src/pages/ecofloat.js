import { mountObstaclePanel } from '../components/obstacle-panel.js';
import { subscribe, getState } from '../store/store.js';
import { $, set } from '../utils/dom.js';
import { fmtCoord } from '../utils/format.js';
import { boatView, fmtThrust, BIN_TEXT } from '../utils/views.js';
import { createLiveMap } from '../components/live-map.js';
import { hasFix } from '../components/panels.js';
import { isOperator } from '../services/auth.js';
import { binReset } from '../services/commands.js';
import { MISSION_STATE, BIN_STATUS_COLOR, TEMP_WARN_C, TEMP_DANGER_C, batteryView } from '../config/constants.js';

// Order on the page: what matters most first (status strip), then where the boat is, then details.
const tile = (id, label) => `<div class="st-tile" id="${id}"><div class="st-label">${label}</div>
  <div class="st-value" id="${id}V">--</div><div class="st-note" id="${id}N">&nbsp;</div></div>`;
const box = (id, label) => `<div class="stat-box"><label>${label}</label><div class="val" id="${id}">--</div></div>`;

const PAGE = `
<div id="page-ecofloat" class="page">
  <div class="analytics-inner">
    <div class="analytics-header"><h1>Live status</h1><div class="eco-sub" id="ecoDevice"></div></div>
    <div class="st-strip" id="ecoStrip">
      ${tile('stBoat', 'Boat')}${tile('stMission', 'Mission')}${tile('stBat', 'Battery')}${tile('stGps', 'GPS')}${tile('stBin', 'Bin (estimated)')}
    </div>
    <div class="eco-wide">
      <div class="stats-card eco-map-card"><div class="card-label">Map</div><div id="ecoMap"></div></div>
      <div class="stats-card"><div class="card-label">Latest detections</div>
        <div id="detectionLog" class="eco-log"><div class="empty-state">No detections yet</div></div></div>
    </div>
    <div class="eco-grid" id="ecoGrid">
      <div class="stats-card eco-live"><div class="card-label">Position</div>
        <div class="stat-row">${box('ecoLat', 'Latitude')}${box('ecoLon', 'Longitude')}</div>
        <div class="stat-row">${box('ecoHead', 'Heading')}${box('ecoSpeed', 'Speed')}</div></div>
      <div class="stats-card eco-live"><div class="card-label">Thrusters</div>
        <div class="stat-row">${box('ecoMotL', 'Left')}${box('ecoMotR', 'Right')}</div>
        ${box('ecoEsc', 'Motor controller')}</div>
      <div id="ecoObsSlot" style="display:contents"></div>
      <div class="stats-card eco-live eco-half"><div class="card-label">Bin</div>
        <div class="progress-bar" role="img" id="ecoBinRole" aria-label="Bin level"><div class="progress-fill" id="ecoBinBar" style="width:0%"></div></div>
        <div class="eco-sub" id="ecoBinNote" style="margin:8px 0">No bin data yet</div>
        <button class="cmd-btn cmd-home eco-bin-reset" id="ecoBinReset">Bin emptied: reset count</button>
        <div class="eco-sub" id="ecoBinWhy"></div></div>
      <div class="stats-card eco-live eco-half"><div class="card-label">Onboard computer</div>
        <div class="stat-row stat-3">${box('ecoTemp', 'Temperature')}${box('ecoCpu', 'Processor')}${box('ecoMem', 'Memory')}</div></div>
    </div>
  </div>
</div>`;

const ecoMap = createLiveMap('ecoMap');
const cls = (id, c) => { const el = $(id); if (el) el.className = 'val' + (c ? ` ${c}` : ''); };
function put(id, value, note, tone = '') {
  set(`${id}V`, value); set(`${id}N`, note || '\u00a0');
  const el = $(id); if (el) el.dataset.tone = tone;
}

function renderBoat() {
  const s = getState(), v = boatView(s);
  put('stBoat', v.text, v.sub, v.tone);
  $('ecoGrid')?.classList.toggle('eco-stale', !v.live);
  $('ecoStrip')?.classList.toggle('eco-stale', !v.live);
}

function render(s) {
  renderBoat();
  set('ecoDevice', s.deviceId ? `EcoFloat 01 · ${s.deviceId}` : 'EcoFloat 01');

  const st = s.mission?.state || s.fsmState, m = MISSION_STATE[st], mi = s.mission;
  const where = st === 'NAVIGATE' && mi?.wp_index ? `waypoint ${mi.wp_index} of ${mi.wp_total}${mi.dist_m != null ? `, ${mi.dist_m} m to go` : ''}`
    : st === 'RETURN_HOME' && mi?.dist_m != null ? `${mi.dist_m} m to home` : (st === 'FAULT' && mi?.reason) || '';
  put('stMission', m ? m.label : '--', where, m?.tone);

  const sys = s.system;
  if (sys) {
    const bv = batteryView(sys);        // voltage + level; no percent, because current is not measured
    if (!bv) put('stBat', 'Not measured', 'battery sensor not reporting', 'warn');
    else put('stBat', bv.text, bv.note, bv.tone === 'danger' ? 'bad' : bv.tone || 'good');
    const cpu = Number(sys.cpu_percent ?? NaN), mem = Number(sys.memory_percent ?? NaN), t = Number(sys.cpu_temp_c ?? NaN);
    set('ecoCpu', Number.isFinite(cpu) ? `${cpu.toFixed(0)} %` : '--');
    set('ecoMem', Number.isFinite(mem) ? `${mem.toFixed(0)} %` : '--');
    set('ecoTemp', Number.isFinite(t) ? `${t.toFixed(0)} °C` : '--');
    cls('ecoTemp', t >= TEMP_DANGER_C ? 'danger' : t >= TEMP_WARN_C ? 'warn' : '');
  }

  const g = s.gps;
  if (g || mi?.gps) {
    const fix = mi?.gps ? !!mi.gps.fresh : hasFix(g) && g.fix !== false;
    const sats = mi?.gps?.sats ?? g?.satellites, hdop = mi?.gps?.hdop ?? g?.hdop;
    put('stGps', fix ? 'Position OK' : 'No position', [sats != null && `${sats} satellites`, hdop != null && `HDOP ${hdop}`].filter(Boolean).join(', '), fix ? 'good' : 'bad');
  }
  if (g) {
    const fix = hasFix(g);
    set('ecoLat', fix ? fmtCoord(g.latitude) : '--');
    set('ecoLon', fix ? fmtCoord(g.longitude) : '--');
    set('ecoHead', g.heading == null || g.heading_valid === false ? '--' : `${Number(g.heading).toFixed(0)}°`);
    set('ecoSpeed', `${Number(g.speed || 0).toFixed(2)} m/s`);
  }

  const mot = s.motors;
  if (mot) {
    set('ecoMotL', fmtThrust(mot.motor_left_throttle));
    set('ecoMotR', fmtThrust(mot.motor_right_throttle));
    set('ecoEsc', { ARMED: 'Ready', DISARMED: 'Not ready' }[mot.esc_status] || mot.esc_status || '--');
    cls('ecoEsc', mot.esc_status === 'DISARMED' ? 'warn' : '');
  }

  const b = s.bin;
  if (b) {
    const fill = Math.max(0, Math.min(100, Number(b.fill_percent || 0))), n = Number(b.items_collected || 0);
    const items = `${n} item${n === 1 ? '' : 's'} counted`;
    put('stBin', BIN_TEXT[b.status] || '--', items, { FULL: 'bad', NEAR_FULL: 'warn' }[b.status] || 'good');
    const bar = $('ecoBinBar');
    if (bar) { bar.style.width = `${fill}%`; bar.style.background = BIN_STATUS_COLOR[b.status] || 'var(--teal)'; }
    $('ecoBinRole')?.setAttribute('aria-label', `Bin level about ${fill.toFixed(0)} percent, estimated`);
    set('ecoBinNote', `About ${fill.toFixed(0)} %, estimated from ${items}`);
  }
  const op = isOperator(), rb = $('ecoBinReset');
  if (rb) rb.disabled = !op || s.connection !== 'online';
  set('ecoBinWhy', op ? '' : 'Unlock with the operator key on the Manual page to reset.');
}

// Adds the page and its nav button; the app shell must already be mounted.
export function mountEcofloatPage() {
  document.getElementById('nav-landing')?.insertAdjacentHTML('afterend',
    '<button class="nav-btn" id="nav-ecofloat" data-page="ecofloat">Live Status</button>');
  document.getElementById('app').insertAdjacentHTML('beforeend', PAGE);
  mountObstaclePanel($('ecoObsSlot'), { compact: true });
  ecoMap.init();
  $('ecoBinReset').addEventListener('click', () => {
    if (confirm('Is the bin empty now? The item count and fill estimate go back to zero.')) binReset();
  });

  const banner = document.createElement('div');
  banner.id = 'simBanner';
  banner.textContent = 'SIMULATED DATA: not from a real EcoFloat';
  document.body.appendChild(banner);

  subscribe((s) => {
    render(s);
    banner.style.display = s.simulated && s.deviceStatus === 'online' ? 'block' : 'none';
  });
  setInterval(renderBoat, 1000);
  render(getState());
}

// Call when the page is shown (the map needs a visible container)
export const ensureEcoMap = () => ecoMap.ensure();
