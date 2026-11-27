import { budgetPeriods, budgetTimezone, createGateway, models, updateProfile } from './gateway.js';

export function openGatewayStore(db, defaults) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_profiles (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS gateway_events (
      id INTEGER PRIMARY KEY, task_id TEXT, agent TEXT NOT NULL, day TEXT NOT NULL,
      month TEXT NOT NULL, credits INTEGER NOT NULL, payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS gateway_usage ON gateway_events (agent, month, day);
  `);
  const seed = db.prepare('INSERT OR IGNORE INTO agent_profiles VALUES (?, ?)');
  for (const profile of defaults) seed.run(profile.id, JSON.stringify(profile));
  const get = db.prepare('SELECT payload FROM agent_profiles WHERE id = ?');
  const save = db.prepare('UPDATE agent_profiles SET payload = ? WHERE id = ?');
  const append = db.prepare('INSERT INTO gateway_events (task_id, agent, day, month, credits, payload) VALUES (?, ?, ?, ?, ?, ?)');
  const recent = db.prepare('SELECT id, task_id, payload FROM gateway_events ORDER BY id DESC LIMIT 60');
  const sum = db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN day = ? THEN credits ELSE 0 END), 0) AS daily,
      COALESCE(SUM(credits), 0) AS monthly
    FROM gateway_events WHERE agent = ? AND month = ?
  `);

  function transaction(run) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = run();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const profiles = () => defaults.map((profile) => ({
    ...profile, ...JSON.parse(get.get(profile.id).payload),
    eligibleTools: profile.eligibleTools, identity: profile.identity,
  }));
  const spend = (id, { day, month }) => sum.get(day, id, month);
  const log = (event, taskId, period) => append.run(taskId, event.agent, period.day, period.month, event.credits ?? 0, JSON.stringify(event));

  return {
    transaction,
    audit: (event, taskId, now) => log(event, taskId, budgetPeriods(now)),
    snapshot() {
      const period = budgetPeriods();
      return {
        profiles: profiles().map((profile) => ({ ...profile, spend: spend(profile.id, period) })),
        models, period, timezone: budgetTimezone,
        events: recent.all().map(({ id, task_id: taskId, payload }) => ({ id, taskId, ...JSON.parse(payload) })),
      };
    },
    forTask(taskId, timestamp, simulate429Agent, run) {
      return transaction(() => {
        const period = budgetPeriods(timestamp);
        const gateway = createGateway({ profiles: profiles(), spend: (id) => spend(id, period), simulate429Agent });
        const value = run(gateway);
        for (const event of gateway.trace) log(event, taskId, period);
        return value;
      });
    },
    update(id, input) {
      return transaction(() => {
        const current = profiles().find((profile) => profile.id === id);
        if (!current) return { status: 404, error: 'Agent profile not found.' };
        const profile = updateProfile(current, input);
        const now = new Date();
        log({
          agent: id, identity: current.identity, action: 'update_profile',
          decision: profile ? 'allowed' : 'denied',
          detail: profile ? 'Local operator updated the agent profile.' : 'Profile settings failed validation.',
          at: now.toISOString(),
        }, null, budgetPeriods(now));
        if (!profile) return { status: 400, error: 'Check model selections, credit limits, and permitted tools.' };
        save.run(JSON.stringify(profile), id);
        return { status: 200 };
      });
    },
  };
}
