import test from 'node:test';
import assert from 'node:assert/strict';

// 1. Slot overlap / conflict detection tests
function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

test('slot overlap detects conflicting booking', () => {
  const s1 = Date.parse('2026-12-26T14:00:00Z');
  const e1 = Date.parse('2026-12-26T15:00:00Z');
  const s2 = Date.parse('2026-12-26T14:30:00Z');
  const e2 = Date.parse('2026-12-26T15:30:00Z');
  assert.equal(overlaps(s1, e1, s2, e2), true);
});

test('slot overlap allows back-to-back non-overlapping booking', () => {
  const s1 = Date.parse('2026-12-26T14:00:00Z');
  const e1 = Date.parse('2026-12-26T15:00:00Z');
  const s2 = Date.parse('2026-12-26T15:00:00Z');
  const e2 = Date.parse('2026-12-26T16:00:00Z');
  assert.equal(overlaps(s1, e1, s2, e2), false);
});

// 2. API auth guard integration test against handlers
test('profile, shared-state, queue, and telemetry handlers reject unauthenticated GET requests with 401', async () => {
  const profileMod = await import('../backend/profile.ts');
  const sharedMod = await import('../backend/shared-state.ts');
  const queueMod = await import('../backend/queue.ts');
  const telemetryMod = await import('../backend/telemetry.ts');

  for (const mod of [profileMod, sharedMod, queueMod, telemetryMod]) {
    let statusCode = 0;
    let jsonBody = null;
    const req = { method: 'GET', headers: {}, query: {} };
    const res = {
      setHeader() {},
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      },
    };
    await mod.default(req, res);
    assert.equal(statusCode, 401);
    assert.equal(typeof jsonBody?.error, 'string');
  }
});
