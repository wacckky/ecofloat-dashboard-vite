// Turns stored records into the numbers and bars of the Analytics page (pure, tested in tests/views.test.js).
import { haversine } from './format.js';
import { detectionKind } from './views.js';

const DAY = 86400000;
const midnight = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
export const DAYS = { today: 1, '7days': 7, '30days': 30 };
export const timeOf = (r) => Date.parse(r?.timestamp ?? r?.received_at);

/** Today = since midnight here. 7 and 30 days include today. */
export const rangeStart = (range, now = Date.now()) => addDays(midnight(now), 1 - (DAYS[range] || 1));
export const inRange = (list, range, now = Date.now()) => {
  const from = rangeStart(range, now);
  return list.filter((r) => { const t = timeOf(r); return t >= from && t <= now + DAY; });
};

/** Litter per hour (today) or per day (7 / 30 days): [{ label, value }] */
export function bars(list, range, now = Date.now()) {
  const litter = list.filter((d) => detectionKind(d.label) === 'litter');
  if (range === 'today') {
    return Array.from({ length: 24 }, (_, h) => ({ label: `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`,
      value: litter.filter((d) => new Date(timeOf(d)).getHours() === h).length }));
  }
  const from = rangeStart(range, now);
  return Array.from({ length: DAYS[range] }, (_, i) => {
    const a = addDays(from, i), b = addDays(from, i + 1);
    return { label: new Date(a).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      value: litter.filter((d) => timeOf(d) >= a && timeOf(d) < b).length };
  });
}

/** Metres travelled: only steps between close readings while the boat reports it is moving (GPS jitter at rest is not travel). */
export function distanceM(gps) {
  const p = gps.filter((g) => Number(g.latitude) && Number(g.longitude) && Number.isFinite(timeOf(g))).sort((a, b) => timeOf(a) - timeOf(b));
  let m = 0;
  for (let i = 1; i < p.length; i++) {
    const dt = timeOf(p[i]) - timeOf(p[i - 1]);
    if (dt <= 0 || dt > 10000 || Number(p[i].speed ?? 1) < 0.1) continue;
    m += haversine([Number(p[i - 1].latitude), Number(p[i - 1].longitude)], [Number(p[i].latitude), Number(p[i].longitude)]);
  }
  return Math.round(m);
}
