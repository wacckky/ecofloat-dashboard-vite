// Keep in sync with app/config.py on the Raspberry Pi.
export const MAP_DEFAULT_CENTER = [14.5995, 120.9842];
export const MAP_DEFAULT_ZOOM = 16;
export const MAX_PATH_POINTS = 1000;
export const MAX_DETECTIONS = 50;       // kept in memory for the live list and map
export const DETECTION_FETCH = 500;     // most the backend returns in one request
export const GPS_FETCH = 1000;          // same, for GPS history

export const WS_MESSAGE = {
  GPS: 'gps', SYSTEM: 'system', MOTORS: 'motors', DETECTION: 'detection', BIN: 'bin',
  FSM: 'fsm', DEVICE: 'device', HEARTBEAT: 'heartbeat',
  MISSION: 'mission', MISSION_PLAN: 'mission_plan', MISSION_RESULT: 'mission_result',
  OBSTACLE: 'obstacle',
};

// Front sonars + obstacle avoidance (telemetry/obstacle, contract v0.3)
export const OBSTACLE = {
  staleMs: 5000,          // no message for this long -> "Sonar: no data"
  maxShowCm: 450,         // sensor range
  states: {
    CLEAR: { text: 'Clear', tone: 'ok' },
    TURN: { text: 'Avoiding: turning away', tone: 'warn' },
    PASS: { text: 'Avoiding: moving aside', tone: 'warn' },
    PARALLEL: { text: 'Avoiding: passing obstacle', tone: 'warn' },
    BACKOFF: { text: 'Obstacle very close: backing off', tone: 'danger' },
    WAIT: { text: 'Obstacle: waiting', tone: 'warn' },
    BLOCKED: { text: 'Blocked: operator needed', tone: 'danger' },
  },
};


export const MOTOR_CMD = { FORWARD: 'F', BACKWARD: 'B', LEFT: 'L', RIGHT: 'R', STOP: 'S' };
export const MOTOR_RESEND_MS = 300; // must stay under the ESP32 watchdog (heartbeat 0.5 s)

export const BIN_STATUS_COLOR = {
  EMPTY: 'var(--green)', PARTIALLY_FILLED: 'var(--blue)',
  NEAR_FULL: 'var(--amber)', FULL: 'var(--red)',
};

// Battery: INA226 measures VOLTAGE only (4S LiFePO4, 12.8 V nominal). The boat sends a level
// (FULL / OK / LOW / CRITICAL) from a rest-voltage table; these are only a fallback.
export const BATTERY_WARN_V = 13.1;
export const BATTERY_DANGER_V = 12.8;
export const BATTERY_LEVEL = {
  FULL:     { label: 'Full',                tone: '' },
  OK:       { label: 'Good',                tone: '' },
  LOW:      { label: 'Low: charge soon',    tone: 'warn' },
  CRITICAL: { label: 'Critical: charge now', tone: 'danger' },
};
export function batteryView(sys) {
  // -> { text, tone, note } or null when there is no battery reading
  if (!sys || sys.battery_voltage == null) return null;
  const v = Number(sys.battery_voltage);
  const lv = BATTERY_LEVEL[sys.battery_level];
  const tone = lv ? lv.tone : (v < BATTERY_DANGER_V ? 'danger' : v < BATTERY_WARN_V ? 'warn' : '');
  const load = sys.battery_under_load ? ' · under load (reads lower)' : '';
  return { text: `${v.toFixed(2)} V`, tone, note: `${lv ? lv.label : 'voltage only'}${load}` };
}

export const WS_RECONNECT = { baseMs: 1000, maxMs: 30000 };
export const API_TIMEOUT_MS = 60000; // Render free tier can take 50 s or more to wake up

// Device presence: online if any telemetry arrived within this window (GPS is 1 Hz)
export const DEVICE_STALE_MS = 15000;

// Friendly mission labels for the raw FSM states (see docs/MESSAGE_CONTRACT.md)
export const MISSION_STATE = {
  IDLE: { label: 'Idle', tone: 'neutral' },
  HOLD: { label: 'On mission', tone: 'good' },
  NAVIGATE: { label: 'On mission', tone: 'good' },
  COLLECT: { label: 'On mission', tone: 'good' },
  AVOID: { label: 'On mission', tone: 'good' },
  RECOVERY: { label: 'On mission', tone: 'warn' },
  RTH: { label: 'Returning to dock', tone: 'warn' },
  DOCK: { label: 'Docked', tone: 'neutral' },
  MANUAL: { label: 'Manual control', tone: 'good' },
  FAULT: { label: 'Fault', tone: 'bad' },
  RETURN_HOME: { label: 'Returning home', tone: 'warn' },
  DONE: { label: 'Finished', tone: 'neutral' },   // used by missions and heading hold
  HEADING_HOLD: { label: 'Heading hold', tone: 'good' },
};

export const TEMP_WARN_C = 70;   // Raspberry Pi 5 starts throttling around 80 C
export const TEMP_DANGER_C = 80;
export const BATTERY_WARN_PCT = 30;
export const BATTERY_DANGER_PCT = 20; // the Pi's FSM returns home at 20%

// Mission planner. Keep in sync with app/config.py on the Pi.
export const MISSION_LIMITS = {
  maxWaypoints: 50, maxFence: 100, maxSpanM: 2000,
  tooCloseM: 2.0,        // GEO_TOO_CLOSE_M
  tightM: 6.0,           // the boat slows down within this distance of the wall
  gpsErrorM: 2.5,        // typical NEO-M8N error in the open
  arriveM: 3.0,          // WP_ARRIVE_RADIUS_M
  cruiseMps: 0.37,       // measured on the creek at 35 % thrust, 8 Dec 2026
  rthTimeoutS: 300,      // RTH_TIMEOUT_S
};
// "Capture from boat": average the boat's GPS before saving a point
export const CAPTURE = { seconds: 30, minSamples: 15, maxSpreadM: 3.0, minSats: 6, maxHdop: 2.0 };

// Map layers for the planner. Esri imagery for placing points; plain map as a check.
export const TILES = {
  imagery: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxNativeZoom: 19,
  },
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxNativeZoom: 19,
  },
};

// L1 heading hold panel. Keep in sync with app/config.py on the Pi (HEADING_HOLD_*).
export const HEADING_HOLD = {
  stepDeg: 10, bandDeg: 15,
  speedMin: 20, speedMax: 60, speedDefault: 35,
  durations: [30, 60, 90], durationDefault: 60,
};
