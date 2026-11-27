import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { sampleCatalog } from './catalog.js';
import { openGatewayStore } from './gateway-store.js';
import { openReviewStore } from './review-store.js';
import { agentProfiles, runBrief } from './workflow.js';

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const catalog = new Map(sampleCatalog.map((item) => [item.id, { ...item }]));
  const gateway = openGatewayStore(db, agentProfiles);
  let writes = 0;
  const review = openReviewStore(db, gateway, {
    readProduct: (id) => catalog.get(id),
    saveProduct: (item) => { writes += 1; catalog.set(item.id, item); },
  });
  function run(brief, id, language = "en") {
    return gateway.forTask(id, new Date(), null, (policy) => {
      const context = review.context();
      const { requests, ...result } = runBrief(brief, [...catalog.values()], policy, context, language);
      const approvalIds = requests.map(({ action, payload }) => review.request(id, action, payload).id);
      review.remember({ id, brief, approvalIds, ...result }, context);
      return { ...result, approvalIds };
    });
  }
  return { catalog, gateway, review, run, writes: () => writes };
}

test('price changes wait for approval, apply once, and reject stale requests', (t) => {
  const { catalog, gateway, review, run, writes } = fixture(t);
  const [id] = run('Set the price of pistachio chocolate to $5.25.', 'first').approvalIds;
  const [stale] = run('Set the price of pistachio chocolate to $5.50.', 'second').approvalIds;
  assert.equal(catalog.get('pistachio').priceCents, 400);
  assert.equal(review.decide(id, 'approve').approval.status, 'approved');
  assert.equal(catalog.get('pistachio').priceCents, 525);
  assert.equal(review.decide(id, 'approve').approval.status, 'approved');
  assert.equal(review.decide(id, 'reject').status, 409);
  assert.equal(review.decide(stale, 'approve').approval.status, 'stale');
  assert.equal(writes(), 1);
  assert.ok(gateway.snapshot().events.some(({ approvalId, decision }) => approvalId === id && decision === 'allowed'));
});

test('publishing is pending until reviewed and conversation reset preserves the queue', (t) => {
  const { review, run } = fixture(t);
  const first = run('Draft and schedule a Reel for pistachio chocolate.', 'first');
  assert.equal(first.trace.at(-1).decision, 'pending_approval');
  const [id] = first.approvalIds;
  assert.match(review.list()[0].payload.caption, /Pistachio Chocolate/);
  const compacted = review.manageContext('summarize');
  assert.match(compacted.summary, /video draft/);
  assert.equal(compacted.recent.length, 0);
  assert.match(run('Draft a TikTok for the same product.', 'second').draft.title, /Pistachio/);
  assert.notEqual(review.manageContext('reset').id, compacted.id);
  assert.equal(run('Draft a TikTok for the same product.', 'third').draft.title, 'Mahall Chocolate');
  assert.equal(review.list()[0].status, 'pending_approval');
  assert.equal(review.decide(id, 'reject').approval.status, 'rejected');
});

test('the gateway blocks approval requests without an authorized draft or an exact product match', (t) => {
  const { gateway, run } = fixture(t);
  const profile = gateway.snapshot().profiles.find(({ id }) => id === 'content');
  gateway.update('content', { ...profile, tools: [] });
  assert.deepEqual(run('Draft and schedule a Reel.', 'draft').approvalIds, []);
  assert.deepEqual(run('Set the price of pistachio and almond chocolate to $7.', 'price').approvalIds, []);
});

test('Turkish tasks render matching templates and accept comma-decimal price requests', (t) => {
  const { review, run } = fixture(t);
  const draft = run('Fıstıklı çikolata için 15 saniyelik Reel hazırla.', 'localized-reel', 'tr').draft;
  assert.equal(draft.duration, 15);
  assert.match(draft.hook, /kırılma sesini/);
  assert.match(draft.title, /Fıstıklı Çikolata/);
  assert.match(draft.shots[0][0], / sn$/);
  const [id] = run('Fıstıklı çikolatanın fiyatını 5,50 dolara ayarla.', 'localized-price', 'tr').approvalIds;
  assert.equal(review.list().find((approval) => approval.id === id)?.payload.newPriceCents, 550);
});
