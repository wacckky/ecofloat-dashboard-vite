// node --test tests/   (pure function: no browser needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { obstacleView } from '../src/components/obstacle-panel.js';

const now = 100000;
const msg = (o) => ({ sonar_ok: true, stop_cm: 70, avoid_cm: 200, state: 'CLEAR', guard: false, ...o });

test('no message or stale -> no data', () => {
  assert.equal(obstacleView(null, 0, now).banner, 'Sonar: no data');
  assert.equal(obstacleView(msg({}), now - 6000, now).ok, false);
});

test('distances and colours', () => {
  const v = obstacleView(msg({ left_cm: 50, right_cm: null }), now, now);
  assert.equal(v.left, '50 cm');
  assert.equal(v.right, 'clear');
  assert.equal(v.leftTone, 'danger');
  assert.equal(v.rightTone, 'ok');
  assert.equal(obstacleView(msg({ left_cm: 150 }), now, now).leftTone, 'warn');
});

test('guard while clear shows forward blocked', () => {
  const v = obstacleView(msg({ left_cm: 60, guard: true }), now, now);
  assert.equal(v.banner, 'Obstacle ahead: forward blocked');
  assert.equal(v.tone, 'danger');
});

test('avoid states and waiting time', () => {
  assert.equal(obstacleView(msg({ state: 'TURN', reason: 'x' }), now, now).banner, 'Avoiding: turning away');
  const w = obstacleView(msg({ state: 'WAIT', reason: 'blocked ahead on both sides', wait_s: 12.4 }), now, now);
  assert.equal(w.banner, 'Obstacle: waiting');
  assert.match(w.detail, /12 s/);
  assert.equal(obstacleView(msg({ state: 'BLOCKED' }), now, now).tone, 'danger');
});

test('sonar_ok false -> no data', () => {
  assert.equal(obstacleView(msg({ sonar_ok: false }), now, now).ok, false);
});
