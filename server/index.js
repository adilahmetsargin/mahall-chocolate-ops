import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { agentProfiles, runBrief } from './workflow.js';
import { catalogUpdate, sampleCatalog } from './catalog.js';
import { media } from './media.js';
import { openGatewayStore } from './gateway-store.js';
import { openReviewStore } from './review-store.js';

const databasePath = process.env.DATABASE_PATH || 'data/mahall.sqlite';
if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
const db = new DatabaseSync(databasePath);
db.exec('PRAGMA busy_timeout = 5000');
db.exec('CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL)');
const insert = db.prepare('INSERT INTO tasks VALUES (?, ?, ?)');
const gatewayStore = openGatewayStore(db, agentProfiles);
const latest = db.prepare('SELECT payload FROM tasks ORDER BY rowid DESC LIMIT 30');

db.exec('CREATE TABLE IF NOT EXISTS catalog (id TEXT PRIMARY KEY, payload TEXT NOT NULL)');
const seed = db.prepare('INSERT OR IGNORE INTO catalog VALUES (?, ?)');
const readProduct = db.prepare('SELECT payload FROM catalog WHERE id = ?');
const saveProduct = db.prepare('UPDATE catalog SET payload = ? WHERE id = ?');
const previousSampleNames = {
  pistachio: 'Antep fıstıklı çikolata',
  hazelnut: 'Fındıklı çikolata',
  almond: 'Bademli çikolata',
  'salted-dark': 'Tuzlu bitter çikolata',
};
db.exec('BEGIN');
try {
  for (const sample of sampleCatalog) {
    seed.run(sample.id, JSON.stringify(sample));
    const current = JSON.parse(readProduct.get(sample.id).payload);
    if (current.name === previousSampleNames[sample.id]) {
      saveProduct.run(JSON.stringify({ ...current, name: sample.name }), sample.id);
    }
  }
  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}
const readCatalog = () => sampleCatalog.map(({ id }) => JSON.parse(readProduct.get(id).payload));

const reviewStore = openReviewStore(db, gatewayStore, {
  readProduct: (id) => {
    const row = readProduct.get(id);
    return row ? JSON.parse(row.payload) : null;
  },
  saveProduct: (product) => saveProduct.run(JSON.stringify(product), product.id),
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12kb' }));
app.use('/api/media', media);

app.get('/api/workspace', (_req, res) => {
  const gateway = gatewayStore.snapshot();
  res.json({ agents: gateway.profiles, gateway, approvals: reviewStore.list(), context: reviewStore.context(), catalog: readCatalog(), tasks: latest.all().map(({ payload }) => JSON.parse(payload)) });
});
app.get('/api/gateway', (_req, res) => res.json(gatewayStore.snapshot()));
app.put('/api/gateway/profiles/:id', (req, res) => {
  const { status, error } = gatewayStore.update(req.params.id, req.body);
  return res.status(status).json(error ? { error } : gatewayStore.snapshot());
});
app.get('/api/review', (_req, res) => res.json({ approvals: reviewStore.list(), context: reviewStore.context() }));
app.post('/api/approvals/:id/decision', (req, res) => {
  const decision = req.body?.decision;
  if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ error: 'Choose approve or reject.' });
  const { status, error, approval } = reviewStore.decide(req.params.id, decision);
  return res.status(status).json(error ? { error } : { approval, catalog: readCatalog() });
});
app.post('/api/context', (req, res) => {
  const action = req.body?.action;
  if (!['summarize', 'reset'].includes(action)) return res.status(400).json({ error: 'Choose summarize or reset.' });
  return res.json(reviewStore.manageContext(action));
});
app.put('/api/catalog/:id', (req, res) => {
  const row = readProduct.get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Product not found.' });
  const product = catalogUpdate(JSON.parse(row.payload), req.body);
  if (!product) return res.status(400).json({ error: 'Check the product fields and numeric ranges.' });
  saveProduct.run(JSON.stringify(product), product.id);
  return res.json(product);
});
app.post('/api/tasks', (req, res) => {
  const brief = typeof req.body?.brief === 'string' ? req.body.brief.trim() : '';
  if (!brief || brief.length > 2000) return res.status(400).json({ error: 'The brief must be 1–2,000 characters long.' });

  const simulate429Agent = req.body?.simulate429Agent ?? null;
  if (simulate429Agent !== null && !agentProfiles.some(({ id }) => id === simulate429Agent)) {
    return res.status(400).json({ error: 'Select a valid agent for the rate-limit simulation.' });
  }

  const id = randomUUID();
  const now = new Date();
  const task = gatewayStore.forTask(id, now, simulate429Agent, (gateway) => {
    const context = reviewStore.context();
    const language = req.body?.language === 'tr' ? 'tr' : 'en';
    const { requests, ...output } = runBrief(brief, readCatalog(), gateway, context, language);
    const approvalIds = requests.map(({ action, payload }) => reviewStore.request(id, action, payload).id);
    const result = { id, language, contextId: context.id, createdAt: now.toISOString(), brief, ...output, approvalIds };
    reviewStore.remember(result, context);
    insert.run(id, result.createdAt, JSON.stringify(result));
    return result;
  });
  return res.status(201).json(task);
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use(express.static(resolve('dist')));
app.use((error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413) {
    return res.status(error.status).json({ error: 'The request body is invalid or too large.' });
  }
  console.error(error);
  return res.status(500).json({ error: 'The request could not be saved.' });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, '127.0.0.1', (error) => {
  if (error) {
    console.error(`Unable to start the local server (${error.code}): ${error.message}`);
    db.close();
    process.exitCode = 1;
    return;
  }
  console.log(`Mahall Ops · http://127.0.0.1:${port}`);
});
