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

test('runs a market, brand and content brief in order using the current catalog', () => {
  const catalog = [
    { id: 'pistachio', name: 'Roasted Pistachio', grams: 30, stock: 3, target: 15, costCents: 125, packagingCents: 25, priceCents: 400 },
    { id: 'salted-dark', name: 'Dark Bar', grams: 80, stock: 20, target: 18, costCents: 210, packagingCents: 30, priceCents: 0 },
  ];
  const result = runBrief('Fıstıklı ve tuzlu bitter ürünlere üretim planı, etiket ve Reel hazırla.', catalog);
  assert.deepEqual(result.trace.map(({ agent }) => agent), ['orchestrator', 'market', 'brand', 'content']);
  assert.equal(result.marketPlan.totalToMake, 12);
  assert.equal(result.marketPlan.items[0].margin, 62.5);
  assert.equal(result.marketPlan.items[1].make, 0);
  assert.equal(result.marketPlan.items[1].margin, null);
  assert.match(result.creative.copy, /Roasted Pistachio/);
  assert.match(result.draft.handoff, /12 to prepare/);
});

test('runs the English portfolio demo with a hyphenated duration', () => {
  const result = runBrief('For the farmers market, create a prep plan for pistachio and salted dark chocolate, a label concept, and a 24-second Reel.');
  assert.equal(result.marketPlan.totalToMake, 34);
  assert.equal(result.draft.duration, 24);
  assert.match(result.creative.copy, /Pistachio Chocolate/);
  assert.match(result.draft.handoff, /22 to prepare/);
});
