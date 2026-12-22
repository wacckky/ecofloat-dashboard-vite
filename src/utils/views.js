// Plain-language views of the raw data (pure functions, tested in tests/views.test.js).
export const fmtAge = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 90 ? `${s} s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} days`;
};

// The BOAT comes first: a working link to our server does not mean the boat is there.
export function boatView(s, now = Date.now()) {
  const age = s.lastSeen ? `last data ${fmtAge(now - s.lastSeen)} ago` : 'no data received yet';
  if (s.connection === 'connecting') return { text: 'Connecting…', tone: 'warn', sub: 'connecting to the server', live: false };
  if (s.connection !== 'online') return { text: 'No server link', tone: 'bad', sub: age, live: false };
  if (s.deviceStatus === 'online') return { text: 'Boat online', tone: 'good', sub: age, live: true };
  if (s.deviceStatus === 'offline') return { text: 'Boat offline', tone: 'bad', sub: age, live: false };
  return { text: 'Waiting for boat', tone: 'warn', sub: age, live: false };
}

// ESC pulse -> percent. Same scale as US_PER_PCT in app/config.py on the Pi (1500 µs = stop, 5 µs per 1 %).
export const thrustPct = (us) => (us == null || !Number.isFinite(Number(us)) ? null : Math.round((Number(us) - 1500) / 5));
export const fmtThrust = (us) => { const p = thrustPct(us); return p == null ? '--' : `${p > 0 ? '+' : ''}${p} %`; };

// What kind of object a detection is. Unknown names count as litter (older models used plastic, can, ...).
const VEGETATION = ['vegetation', 'plant', 'plants', 'leaf', 'leaves', 'water hyacinth'];
const OBSTACLE = ['obstacle', 'rock', 'wood', 'tire', 'wall'];
export function detectionKind(label) {
  const l = String(label ?? '').trim().toLowerCase();
  return VEGETATION.includes(l) ? 'vegetation' : OBSTACLE.includes(l) ? 'obstacle' : 'litter';
}

export const BIN_TEXT = { EMPTY: 'Empty', PARTIALLY_FILLED: 'Partly filled', NEAR_FULL: 'Near full', FULL: 'Full' };
