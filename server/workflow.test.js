import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBrief } from './workflow.js';

test('routes a Turkish brief and uses its requested platform, size and duration', () => {
  const result = runBrief('80 g tuzlu bitter bar için 15 saniyelik TikTok hazırla.');
  assert.equal(result.draft.platform, 'TikTok');
  assert.equal(result.draft.duration, 15);
  assert.match(result.draft.title, /80 g/);
  assert.deepEqual(result.trace.map(({ agent, decision }) => [agent, decision]), [
    ['orchestrator', 'allowed'], ['content', 'allowed'],
  ]);
});

test('denies scheduling while preserving the local content draft', () => {
  const result = runBrief('Fıstıklı bir Reel yaz ve sıraya al.');
  assert.ok(result.draft);
  assert.ok(result.trace.some(({ action, decision }) => action === 'schedule_post' && decision === 'denied'));
});

test('exposes deferred specialists in a mixed request', () => {
  const result = runBrief('Üretim planı çıkar ve bir Reel yaz.');
  assert.deepEqual(result.deferred, ['market']);
  assert.ok(result.draft);
});
