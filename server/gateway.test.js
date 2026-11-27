import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { budgetPeriods } from './gateway.js';
import { openGatewayStore } from './gateway-store.js';
import { agentProfiles, runBrief } from './workflow.js';

const standardProfile = agentProfiles.find(({ id }) => id === 'content');

test('records a primary 429 and bills the fallback once across tasks', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = openGatewayStore(db, agentProfiles);
    const now = new Date();
    assert.equal(store.update('content', { ...standardProfile, dailyCap: 2 }).status, 200);
    const result = store.forTask('first', now, 'content', (gateway) => runBrief('Draft a Reel.', undefined, gateway));
    assert.ok(result.draft);
    assert.deepEqual(result.trace.slice(1).map(({ decision, model, credits }) => [decision, model, credits]), [
      ['rate_limited', 'demo-standard', undefined],
      ['allowed', 'demo-light', 1],
    ]);
    const blocked = store.forTask('second', now, null, (gateway) => runBrief('Draft another Reel.', undefined, gateway));
    assert.equal(blocked.draft, undefined);
    assert.equal(blocked.trace.at(-1).reason, 'budget_exceeded');
    const reopened = openGatewayStore(db, agentProfiles).snapshot();
    assert.deepEqual({ ...reopened.profiles.find(({ id }) => id === 'content').spend }, { daily: 1, monthly: 1 });
    assert.ok(reopened.events.some(({ taskId, httpStatus }) => taskId === 'first' && httpStatus === 429));
  } finally {
    db.close();
  }
});

test('denies over-budget fallbacks and keeps tools inside their agent boundary', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = openGatewayStore(db, agentProfiles);
    assert.equal(store.update('content', { ...standardProfile, tools: ['schedule_post'] }).status, 400);
    const updated = { ...standardProfile, primaryModel: 'demo-light', fallbackModel: 'demo-standard', monthlyCap: 1 };
    assert.equal(store.update('content', updated).status, 200);
    const result = store.forTask('fallback-blocked', new Date(), 'content', (gateway) => runBrief('Draft and schedule a Reel.', undefined, gateway));
    assert.equal(result.draft, undefined);
    assert.ok(result.trace.some((event) => event.action === 'schedule_post' && event.reason === 'tool_not_allowed'));
    assert.match(result.trace.at(-1).detail, /monthly credit cap/);
    assert.equal(result.trace.at(-1).fallback, true);
    assert.equal(store.snapshot().profiles.find(({ id }) => id === 'content').spend.monthly, 0);
  } finally {
    db.close();
  }
});

test('budget windows follow Detroit calendar boundaries', () => {
  assert.deepEqual(budgetPeriods(new Date('2026-12-01T04:59:00Z')), { day: '2026-11-30', month: '2026-11' });
  assert.deepEqual(budgetPeriods(new Date('2026-12-01T05:00:00Z')), { day: '2026-12-01', month: '2026-12' });
});

test('a disabled tool never runs and a provider without fallback fails closed', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const store = openGatewayStore(db, agentProfiles);
    assert.equal(store.update('content', { ...standardProfile, fallbackModel: null }).status, 200);
    const failed = store.forTask('no-fallback', new Date(), 'content', (gateway) => runBrief('Draft a Reel.', undefined, gateway));
    assert.equal(failed.trace.at(-1).reason, 'fallback_unavailable');

    assert.equal(store.update('content', { ...standardProfile, tools: [] }).status, 200);
    const disabled = store.forTask('tool-disabled', new Date(), null, (gateway) => runBrief('Draft a Reel.', undefined, gateway));
    assert.equal(disabled.trace.at(-1).reason, 'tool_not_allowed');
    assert.equal(disabled.draft, undefined);
    assert.equal(store.snapshot().profiles.find(({ id }) => id === 'content').spend.daily, 0);
  } finally {
    db.close();
  }
});
