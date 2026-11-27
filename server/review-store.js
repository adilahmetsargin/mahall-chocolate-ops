import { translate } from '../shared/messages.js';
import { randomUUID } from 'node:crypto';

export function openReviewStore(db, gatewayStore, { readProduct, saveProduct }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, status TEXT NOT NULL, payload TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS approvals_status ON approvals (status);
    CREATE TABLE IF NOT EXISTS conversation (singleton INTEGER PRIMARY KEY CHECK (singleton = 1), payload TEXT NOT NULL);
  `);
  const emptyContext = () => ({ id: randomUUID(), summary: '', recent: [], lastProductId: null });
  db.prepare('INSERT OR IGNORE INTO conversation VALUES (1, ?)').run(JSON.stringify(emptyContext()));
  const readContext = db.prepare('SELECT payload FROM conversation WHERE singleton = 1');
  const saveContext = db.prepare('UPDATE conversation SET payload = ? WHERE singleton = 1');
  const context = () => JSON.parse(readContext.get().payload);
  const putContext = (value) => saveContext.run(JSON.stringify(value));

  const add = db.prepare('INSERT INTO approvals VALUES (?, ?, ?)');
  const get = db.prepare('SELECT payload FROM approvals WHERE id = ?');
  const save = db.prepare('UPDATE approvals SET status = ?, payload = ? WHERE id = ?');
  const pending = db.prepare("SELECT payload FROM approvals WHERE status = 'pending_approval' ORDER BY rowid DESC");
  const closed = db.prepare("SELECT payload FROM approvals WHERE status <> 'pending_approval' ORDER BY rowid DESC LIMIT 20");

  return {
    context,
    list: () => [...pending.all(), ...closed.all()].map(({ payload }) => JSON.parse(payload)),
    request(taskId, action, payload) {
      const approval = { id: randomUUID(), taskId, action, payload, status: 'pending_approval', createdAt: new Date().toISOString() };
      add.run(approval.id, approval.status, JSON.stringify(approval));
      return approval;
    },
    decide(id, decision) {
      return gatewayStore.transaction(() => {
        const row = get.get(id);
        if (!row) return { status: 404, error: 'Approval request not found.' };
        const approval = JSON.parse(row.payload);
        const desired = decision === 'approve' ? 'approved' : 'rejected';
        if (approval.status === desired) return { status: 200, approval };
        if (approval.status !== 'pending_approval') return { status: 409, error: 'This request has already been resolved.' };

        const now = new Date();
        let detail = 'The operator rejected the request.';
        let status = desired;
        if (desired === 'approved' && approval.action === 'change_price') {
          const { productId, oldPriceCents, newPriceCents } = approval.payload;
          const product = readProduct(productId);
          if (!product || product.priceCents !== oldPriceCents || product.name !== approval.payload.name || product.grams !== approval.payload.grams) {
            detail = 'The catalog product or price changed after the request was created.';
            status = 'stale';
          } else {
            saveProduct({ ...product, priceCents: newPriceCents });
            detail = 'The operator approved the change and the local catalog price was updated.';
          }
        } else if (desired === 'approved') {
          detail = 'The operator approved a local publishing simulation.';
        }
        const resolved = { ...approval, status, decidedAt: now.toISOString(), detail };
        save.run(status, JSON.stringify(resolved), id);
        gatewayStore.audit({
          agent: 'operator', identity: 'mahall:local-operator', action: approval.action,
          decision: status === 'approved' ? 'allowed' : 'denied', detail, at: now.toISOString(), approvalId: id,
        }, approval.taskId, now);
        return { status: 200, approval: resolved };
      });
    },
    remember(task, current) {
      const subjects = [
        task.marketPlan && 'market plan', task.creative && 'creative brief', task.draft && 'video draft',
        task.approvalIds.length > 0 && 'approval request',
      ].filter(Boolean);
      if (!subjects.length) return;
      putContext({
        ...current, lastProductId: task.focusProductId ?? current.lastProductId,
        recent: [...current.recent, { taskId: task.id, subject: subjects.map((subject) => translate(task.language, subject)).join(', '), brief: task.brief.slice(0, 150) }].slice(-5),
      });
    },
    manageContext(action) {
      return gatewayStore.transaction(() => {
        const previous = context();
        const next = action === 'reset' ? emptyContext() : {
          ...previous,
          summary: [previous.summary, ...previous.recent.map(({ subject, brief }) => `• ${subject}: ${brief}`)]
            .filter(Boolean).join('\n').slice(-900),
          recent: [],
        };
        putContext(next);
        const now = new Date();
        gatewayStore.audit({
          agent: 'operator', identity: 'mahall:local-operator', action: action === 'reset' ? 'reset_context' : 'summarize_context',
          decision: 'allowed', detail: action === 'reset' ? 'Started a new conversation.' : 'Compacted recent task context.', at: now.toISOString(),
        }, null, now);
        return next;
      });
    },
  };
}
