import assert from 'node:assert/strict';
import test from 'node:test';
import { aiPlayWindow } from '../lib/ai-play-window.js';

test('each AI plays within a stable three-to-six-hour UTC window per day', () => {
  const midnight = Date.parse('2026-12-12T00:00:00.000Z');
  const starts = new Set(), durations = new Set();
  for (const world of ['vanguard', 'forge', 'horizon']) {
    for (let slot = 0; slot < 16; slot++) {
      const plan = aiPlayWindow(world, slot, midnight);
      assert.ok(plan.durationMinutes >= 180 && plan.durationMinutes <= 360);
      assert.ok(plan.startMinute >= 0 && plan.startMinute + plan.durationMinutes <= 1440);
      let activeMinutes = 0;
      for (let minute = 0; minute < 1440; minute++) {
        const actual = aiPlayWindow(world, slot, midnight + minute * 60_000);
        assert.equal(actual.durationMinutes, plan.durationMinutes);
        assert.equal(actual.startMinute, plan.startMinute);
        activeMinutes += Number(actual.active);
      }
      assert.equal(activeMinutes, plan.durationMinutes,
        'A pilot cannot receive scheduled turns outside its daily limit.');
      starts.add(plan.startMinute);
      durations.add(plan.durationMinutes);
    }
  }
  assert.ok(starts.size >= 12 && durations.size >= 12,
    'Pilots must not share one synchronized daily schedule.');
  assert.throws(() => aiPlayWindow('vanguard',16,midnight),/Invalid AI play window/);
});
