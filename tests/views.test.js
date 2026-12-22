// node --test tests/   (pure functions: no browser needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boatView, detectionKind, fmtAge, fmtThrust } from '../src/utils/views.js';
import { bars, distanceM, inRange } from '../src/utils/history.js';
import { confirmsStop } from '../src/services/stop.js';
import { checkPlan } from '../src/services/mission.js';

const now = new Date(2026, 11, 23, 15, 0, 0).getTime(), iso = (ms) => new Date(ms).toISOString(), H = 3600000;
test('a server link alone never reads as "boat online"', () => {
  const s = (o) => ({ connection: 'online', deviceStatus: 'online', lastSeen: now - 41000, ...o });
  assert.equal(boatView(s(), now).text, 'Boat online');
  const off = boatView(s({ deviceStatus: 'offline' }), now);
  assert.deepEqual([off.text, off.live, off.sub], ['Boat offline', false, 'last data 41 s ago']);
  assert.equal(boatView(s({ connection: 'offline' }), now).text, 'No server link');
  assert.equal(boatView(s({ deviceStatus: 'unknown', lastSeen: null }), now).live, false);
});
test('stop is confirmed only by a later report of 0 % on both sides with no mission running', () => {
  const c = (o) => confirmsStop({ at: 1000, motorsAt: 2500, left: 1500, right: 1500, missionState: 'IDLE', ...o });
  assert.ok(c());
  assert.ok(!c({ motorsAt: 1200 })); assert.ok(!c({ right: 1640 })); assert.ok(!c({ left: undefined }));
  assert.ok(!c({ missionState: 'NAVIGATE' }));
});
test('thrust, ages and kinds', () => {
  assert.equal(fmtThrust(1640), '+28 %'); assert.equal(fmtThrust(1275), '-45 %'); assert.equal(fmtThrust(null), '--');
  assert.equal(fmtAge(41000), '41 s'); assert.equal(fmtAge(3 * H), '3 h');
  assert.deepEqual(['LITTER', 'vegetation', 'rock', 'plastic'].map(detectionKind), ['litter', 'vegetation', 'obstacle', 'litter']);
});
test('today is since midnight; longer ranges get one bar per day; vegetation is not litter', () => {
  const d = [{ label: 'litter', timestamp: iso(now - H) }, { label: 'vegetation', timestamp: iso(now - H) },
    { label: 'litter', timestamp: iso(now - 20 * H) }, { label: 'litter', timestamp: iso(now - 40 * 24 * H) }];
  assert.equal(inRange(d, 'today', now).length, 2);
  const h = bars(inRange(d, 'today', now), 'today', now);
  assert.equal(h.length, 24); assert.equal(h[14].value, 1); assert.equal(h[14].label, '2 PM');
  const w = bars(inRange(d, '7days', now), '7days', now);
  assert.equal(w.length, 7); assert.deepEqual([w[6].value, w[5].value], [1, 1]);
  assert.equal(inRange(d, '30days', now).length, 3);
});
test('distance ignores standing still and gaps', () => {
  const g = (s, lat, speed = 0.4) => ({ latitude: lat, longitude: 121, speed, timestamp: iso(now + s * 1000) });
  assert.ok(Math.abs(distanceM([g(0, 14), g(1, 14.0001)]) - 11) <= 1);
  assert.equal(distanceM([g(0, 14), g(1, 14.0001, 0)]), 0);
  assert.equal(distanceM([g(0, 14), g(600, 14.01)]), 0);
});
test('mission time uses the measured speed (186 m is over 8 minutes)', () => {
  const fence = [[14, 121], [14.01, 121], [14.01, 121.01], [14, 121.01]], home = [14.005, 121.005];
  const c = checkPlan({ fence, home, waypoints: [[14.005 + 150 / 111195, 121.005]] });
  assert.ok(c.info.some((t) => t.includes('13 min')), c.info.join());
  assert.ok(c.warnings.some((t) => t.startsWith('Return leg')));
});
