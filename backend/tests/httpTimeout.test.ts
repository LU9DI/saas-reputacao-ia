import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HTTP_TIMEOUTS } from '../lib/httpTimeout.js';

test('httpTimeout: tetos por provedor são finitos e sensatos', () => {
  for (const [name, ms] of Object.entries(HTTP_TIMEOUTS)) {
    assert.ok(Number.isFinite(ms) && ms >= 1_000 && ms <= 60_000, name);
  }
  assert.ok(HTTP_TIMEOUTS.ai > HTTP_TIMEOUTS.payments);
});
