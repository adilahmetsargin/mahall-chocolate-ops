import React, { useState } from 'react';

export const decisions = { allowed: 'Allowed', denied: 'Blocked', deferred: 'Deferred', rate_limited: 'HTTP 429', pending_approval: 'Pending approval' };

export function AgentProfile({ profile, models, onSave }) {
  const [primary, setPrimary] = useState(profile.primaryModel);
  const [fallback, setFallback] = useState(profile.fallbackModel ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setFeedback(null);
    try {
      await onSave(profile.id, {
        primaryModel: primary,
        fallbackModel: fallback || null,
        dailyCap: Number(fields.get('daily')),
        monthlyCap: Number(fields.get('monthly')),
        instructions: fields.get('instructions'),
        tools: fields.getAll('tools'),
      });
      setFeedback({ text: 'Profile saved.' });
    } catch (error) {
      setFeedback({ text: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel gateway-profile" onSubmit={save}>
    <div className="form-row"><h3>{profile.name}</h3><code>{profile.identity}</code></div>
    <fieldset disabled={busy}>
      <label>Instructions<textarea name="instructions" maxLength={2000} rows={2} defaultValue={profile.instructions} /></label>
      <p className="muted">Saved for model integration. The demo uses fixed templates and routing rules.</p>
      <div className="gateway-fields">
        <label>Primary model<select value={primary} onChange={(event) => {
          const next = event.target.value;
          setPrimary(next);
          if (next === fallback) setFallback('');
        }}>
          {models.map(({ id, name, credits }) => <option key={id} value={id}>{name} ({credits} credits)</option>)}
        </select></label>
        <label>Fallback model<select value={fallback} onChange={(event) => setFallback(event.target.value)}>
          <option value="">No fallback</option>
          {models.filter(({ id }) => id !== primary).map(({ id, name, credits }) => <option key={id} value={id}>{name} ({credits} credits)</option>)}
        </select></label>
        <label>Daily credit cap<input name="daily" type="number" min="0" max="1000000" step="1" defaultValue={profile.dailyCap} required /></label>
        <label>Monthly credit cap<input name="monthly" type="number" min="0" max="1000000" step="1" defaultValue={profile.monthlyCap} required /></label>
      </div>
      <fieldset className="gateway-tools">
        <legend>Tool allow-list</legend>
        {profile.eligibleTools.map((tool) => <label key={tool}><input type="checkbox" name="tools" value={tool} defaultChecked={profile.tools.includes(tool)} /> <code>{tool}</code></label>)}
      </fieldset>
      <div className="form-row"><button className="primary">{busy ? 'Saving…' : 'Save profile'}</button>
        {feedback && <span role={feedback.error ? 'alert' : 'status'}>{feedback.text}</span>}
      </div>
    </fieldset>
  </form>;
}

function Budget({ label, used, cap }) {
  return <div className="budget-line">
    <span>{label}</span><strong>{used} / {cap}</strong>
    <meter min="0" max={Math.max(1, cap)} value={Math.min(used, cap)} aria-label={label} />
  </div>;
}

export function GatewayMonitor({ gateway, onTask, visibleTasks, onRefresh }) {
  const [filter, setFilter] = useState('all');
  const [refreshError, setRefreshError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  if (!gateway) return null;
  const { profiles, events, period, timezone } = gateway;
  const agentNames = Object.fromEntries(profiles.map(({ id, name }) => [id, name]));
  const shown = events.filter((event) => filter === 'all'
    || (filter === 'failover' ? event.fallback && event.decision === 'allowed' : event.decision === filter));

  async function refresh() {
    setRefreshError('');
    setRefreshing(true);
    try { await onRefresh(); } catch (error) { setRefreshError(error.message); } finally { setRefreshing(false); }
  }

  return <section id="gateway" className="panel gateway-monitor">
    <div className="form-row"><h2>Gateway monitor</h2><button type="button" className="secondary" onClick={refresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh log'}</button></div>
    {refreshError && <p role="alert" className="error">{refreshError}</p>}
    <p className="muted">Simulated credits · {period.day} · {timezone}. Credits carry no monetary cost.</p>
    <div className="budget-grid">
      {profiles.map((profile) => <article key={profile.id}>
        <strong>{profile.name}</strong>
        <Budget label="Daily" used={profile.spend.daily} cap={profile.dailyCap} />
        <Budget label="Monthly" used={profile.spend.monthly} cap={profile.monthlyCap} />
      </article>)}
    </div>
    <div className="form-row"><h3>Audit trail</h3><label>Event filter<select value={filter} onChange={(event) => setFilter(event.target.value)}>
      <option value="all">All events</option><option value="denied">Blocked</option>
      <option value="pending_approval">Pending approval</option><option value="rate_limited">HTTP 429</option><option value="failover">Successful failovers</option>
    </select></label></div>
    <p className="muted">Latest {events.length} gateway events.</p>
    {shown.length ? <ol className="trace gateway-events">
      {shown.map((event) => <li key={event.id}>
        <div className="gateway-event-line">
          <span className={'pill ' + event.decision}>{event.fallback && event.decision === 'allowed' ? 'Fallback' : decisions[event.decision]}</span>
          <strong>{agentNames[event.agent] ?? (event.agent === 'operator' ? 'Local operator' : event.agent)}</strong><code>{event.action}</code>
          <time dateTime={event.at}>{new Date(event.at).toLocaleString('en-US', { timeZone: timezone })}</time>
        </div>
        <p>{event.detail}{event.model && ` · ${event.model}`}{event.credits && ` · ${event.credits} credits`}</p>
        {event.taskId && visibleTasks.some(({ id }) => id === event.taskId) && <a href="#audit" onClick={() => onTask(event.taskId)}>Open task trace</a>}
      </li>)}
    </ol> : <p className="empty">No events match this filter.</p>}
  </section>;
}
