import { mountObstaclePanel } from '../components/obstacle-panel.js';
import { subscribe, getState } from '../store/store.js';
import { $, set } from '../utils/dom.js';
import { fmtCoord } from '../utils/format.js';
import { createLiveMap } from '../components/live-map.js';
import { hasFix } from '../components/panels.js';
import { isOperator } from '../services/auth.js';
import { binReset } from '../services/commands.js';
import {
  MISSION_STATE, BIN_STATUS_COLOR, TEMP_WARN_C, TEMP_DANGER_C,
  batteryView,
} from '../config/constants.js';

const PAGE = `
<div id="page-ecofloat" class="page">
  <div class="analytics-inner">
    <div class="analytics-header">
      <div><div class="section-label">The Prototype</div><h1>EcoFloat 01</h1></div>
      <div class="eco-sub" id="ecoDevice"></div>
    </div>
    <div class="eco-grid" id="ecoGrid">
      <div class="stats-card">
        <span class="card-icon">📡</span><div class="card-label">Device connection</div>
        <div class="eco-big" id="ecoConn">--</div><div class="eco-sub" id="ecoSeen">&nbsp;</div>
      </div>
      <div class="stats-card eco-live">
        <span class="card-icon">🧭</span><div class="card-label">Mission state</div>
        <div class="eco-big" id="ecoState">--</div><div class="eco-sub" id="ecoRaw">&nbsp;</div>
      </div>
      <div class="stats-card eco-live">
        <span class="card-icon">🔋</span><div class="card-label">Status</div>
        <div class="stat-row">
          <div class="stat-box"><label>Battery</label><div class="val" id="ecoBat">--</div></div>
          <div class="stat-box"><label>Core temp</label><div class="val" id="ecoTemp">--</div></div>
        </div>
        <div class="stat-row">
          <div class="stat-box"><label>CPU</label><div class="val" id="ecoCpu">--</div></div>
          <div class="stat-box"><label>Memory</label><div class="val" id="ecoMem">--</div></div>
        </div>
        <div class="eco-sub" id="ecoBatNote">&nbsp;</div>
      </div>
      <div class="stats-card eco-live">
        <span class="card-icon">📍</span><div class="card-label">Position</div>
        <div class="stat-row">
          <div class="stat-box"><label>Latitude</label><div class="val" id="ecoLat">--</div></div>
          <div class="stat-box"><label>Longitude</label><div class="val" id="ecoLon">--</div></div>
        </div>
        <div class="stat-row">
          <div class="stat-box"><label>Heading</label><div class="val" id="ecoHead">--</div></div>
          <div class="stat-box"><label>Speed</label><div class="val" id="ecoSpeed">--</div></div>
        </div>
        <div class="eco-sub" id="ecoFix">&nbsp;</div>
      </div>
      <div class="stats-card eco-live">
        <span class="card-icon">⚙️</span><div class="card-label">Motors</div>
        <div class="stat-row">
          <div class="stat-box"><label>Left</label><div class="val" id="ecoMotL">--</div></div>
          <div class="stat-box"><label>Right</label><div class="val" id="ecoMotR">--</div></div>
        </div>
        <div class="stat-box"><label>ESC status</label><div class="val" id="ecoEsc">--</div></div>
      </div>
      <div class="stats-card eco-live">
        <span class="card-icon">🗑️</span><div class="card-label">Bin capacity</div>
        <div class="eco-big" id="ecoBinPct">--</div>
        <div class="progress-bar"><div class="progress-fill" id="ecoBinBar" style="width:0%"></div></div>
        <div class="eco-sub" id="ecoBinNote" style="margin-top:8px">&nbsp;</div>
        <button class="cmd-btn cmd-home eco-bin-reset" id="ecoBinReset" title="Operator only: press after emptying the bin">Bin emptied → reset count</button>
      </div>
      <div id="ecoObsSlot" style="display:contents"></div>
    </div>
    <div class="eco-wide">
      <div class="stats-card eco-map-card">
        <div class="card-label">Live map</div>
        <div id="ecoMap"></div>
      </div>
      <div class="stats-card">
        <div class="card-label">Latest detections</div>
        <div id="detectionLog" class="eco-log"><div class="empty-state">// awaiting data</div></div>
      </div>
    </div>
  </div>
</div>`;

const ecoMap = createLiveMap('ecoMap');

const TONE = { good: 'var(--green)', warn: 'var(--amber)', bad: 'var(--red)', neutral: 'var(--teal2)' };
const paint = (id, tone) => { const el = $(id); if (el) el.style.color = TONE[tone] || TONE.neutral; };
const cls = (id, c) => { const el = $(id); if (el) el.className = 'val' + (c ? ` ${c}` : ''); };

function renderAge() {
  const s = getState();
  if (!s.lastSeen) return set('ecoSeen', 'no data received yet');
  const sec = Math.max(0, Math.round((Date.now() - s.lastSeen) / 1000));
  set('ecoSeen', `last data ${sec < 90 ? `${sec} s` : `${Math.round(sec / 60)} min`} ago`);
}

function render(s) {
  const linked = s.connection === 'online';
  const conn = !linked ? ['NO BACKEND LINK', 'warn']
    : { online: ['ONLINE', 'good'], offline: ['OFFLINE', 'bad'], unknown: ['WAITING…', 'warn'] }[s.deviceStatus];
  set('ecoConn', conn[0]); paint('ecoConn', conn[1]);
  set('ecoDevice', s.deviceId ? `ID: ${s.deviceId}` : '');
  renderAge();
  $('ecoGrid')?.classList.toggle('eco-stale', !linked || s.deviceStatus !== 'online');

  // Mission state
  const m = MISSION_STATE[s.fsmState];
  set('ecoState', m ? m.label : '--'); paint('ecoState', m?.tone);
  set('ecoRaw', s.fsmState ? `FSM: ${s.fsmState}` : '\u00a0');

  // Battery + core temperature
  const sys = s.system;
  if (sys) {
    const bv = batteryView(sys);              // voltage + level from the boat; no percent (see paper)
    if (!bv) {                                // sensor missing or switch off: never show a fake 0.0 V alarm
      set('ecoBat', 'not measured');
      cls('ecoBat', '');
      set('ecoBatNote', 'battery sensor not reporting');
    } else {
      set('ecoBat', bv.text);
      cls('ecoBat', bv.tone);
      set('ecoBatNote', bv.note);
    }
    const cpu = Number(sys.cpu_percent), mem = Number(sys.memory_percent);
    set('ecoCpu', Number.isFinite(cpu) ? `${cpu.toFixed(0)}%` : '--');
    set('ecoMem', Number.isFinite(mem) ? `${mem.toFixed(0)}%` : '--');
    const t = Number(sys.cpu_temp_c);
    set('ecoTemp', Number.isFinite(t) ? `${t.toFixed(0)} °C` : '--');
    cls('ecoTemp', t >= TEMP_DANGER_C ? 'danger' : t >= TEMP_WARN_C ? 'warn' : '');
  }

  // Position (moved from the old Dashboard page)
  const g = s.gps;
  if (g) {
    const fix = hasFix(g);
    set('ecoLat', fix ? fmtCoord(g.latitude) : '--');
    set('ecoLon', fix ? fmtCoord(g.longitude) : '--');
    set('ecoHead', g.heading == null || g.heading_valid === false ? '--' : `${Number(g.heading).toFixed(1)}°`);
    set('ecoSpeed', `${Number(g.speed || 0).toFixed(2)} m/s`);
    set('ecoFix', fix ? '\u00a0' : 'NO GPS FIX');
  }

  // Motors + ESC (moved from the old Dashboard page)
  const mot = s.motors;
  if (mot) {
    set('ecoMotL', mot.motor_left_throttle != null ? `${mot.motor_left_throttle} µs` : '--');
    set('ecoMotR', mot.motor_right_throttle != null ? `${mot.motor_right_throttle} µs` : '--');
    set('ecoEsc', mot.esc_status || '--');
  }

  // Bin
  const b = s.bin;
  if (b) {
    const fill = Math.min(100, Number(b.fill_percent || 0));
    const color = BIN_STATUS_COLOR[b.status] || 'var(--teal)';
    set('ecoBinPct', `${fill.toFixed(0)}%`);
    const bar = $('ecoBinBar');
    if (bar) { bar.style.width = `${fill}%`; bar.style.background = color; }
    set('ecoBinNote', `${String(b.status || '').replace(/_/g, ' ')} · ${b.items_collected || 0} items`
      + (b.estimated ? ' · estimated from items counted' : ''));
  }
  const rb = $('ecoBinReset');
  if (rb) rb.disabled = !isOperator() || s.connection !== 'online';
}

// Adds the page and its nav button; the app shell must already be mounted.
export function mountEcofloatPage() {
  document.getElementById('nav-landing')?.insertAdjacentHTML('afterend',
    '<button class="nav-btn" id="nav-ecofloat" data-page="ecofloat">EcoFloat</button>');
  document.getElementById('app').insertAdjacentHTML('beforeend', PAGE);
  mountObstaclePanel($('ecoObsSlot'), { compact: true });
  ecoMap.init();
  $('ecoBinReset').addEventListener('click', () => {
    if (confirm('Is the bin empty now? The item count and fill estimate go back to zero.')) binReset();
  });

  const banner = document.createElement('div');
  banner.id = 'simBanner';
  banner.textContent = '⚠ SIMULATED DATA: not from a real EcoFloat';
  document.body.appendChild(banner);

  subscribe((s) => {
    render(s);
    banner.style.display = s.simulated && s.deviceStatus === 'online' ? 'block' : 'none';
  });
  setInterval(renderAge, 1000);
  render(getState());
}

// Call when the page is shown (the map needs a visible container)
export const ensureEcoMap = () => ecoMap.ensure();
