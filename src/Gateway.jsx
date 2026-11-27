import React, { useState } from 'react';
import { useI18n } from './i18n.jsx';

export const decisions = { allowed: 'Allowed', denied: 'Blocked', deferred: 'Deferred', rate_limited: 'HTTP 429', pending_approval: 'Pending approval' };

export function AgentProfile({ profile, models, onSave }) {
  const { t } = useI18n();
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
    <div className="form-row"><h3>{t(profile.name)}</h3><code>{profile.identity}</code></div>
    <fieldset disabled={busy}>
      <label>{t("Instructions")}<textarea name="instructions" maxLength={2000} rows={2} defaultValue={profile.instructions} placeholder={t(profile.role)} /></label>
      <p className="muted">{t("Saved for model integration. The demo uses fixed templates and routing rules.")}</p>
      <div className="gateway-fields">
        <label>{t("Primary model")}<select value={primary} onChange={(event) => {
          const next = event.target.value;
          setPrimary(next);
          if (next === fallback) setFallback('');
        }}>
          {models.map(({ id, name, credits }) => <option key={id} value={id}>{t(name)} ({t("{count} credits", { count: credits })})</option>)}
        </select></label>
        <label>{t("Fallback model")}<select value={fallback} onChange={(event) => setFallback(event.target.value)}>
          <option value="">{t("No fallback")}</option>
          {models.filter(({ id }) => id !== primary).map(({ id, name, credits }) => <option key={id} value={id}>{t(name)} ({t("{count} credits", { count: credits })})</option>)}
        </select></label>
        <label>{t("Daily credit cap")}<input name="daily" type="number" min="0" max="1000000" step="1" defaultValue={profile.dailyCap} required /></label>
        <label>{t("Monthly credit cap")}<input name="monthly" type="number" min="0" max="1000000" step="1" defaultValue={profile.monthlyCap} required /></label>
      </div>
      <fieldset className="gateway-tools">
        <legend>{t("Tool allow-list")}</legend>
        {profile.eligibleTools.map((tool) => <label key={tool}><input type="checkbox" name="tools" value={tool} defaultChecked={profile.tools.includes(tool)} /> <code>{tool}</code></label>)}
      </fieldset>
      <div className="form-row"><button className="primary">{busy ? t('Saving…') : t('Save profile')}</button>
        {feedback && <span role={feedback.error ? 'alert' : 'status'}>{t(feedback.text)}</span>}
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
  const { t, locale } = useI18n();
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
    <div className="form-row"><h2>{t("Gateway monitor")}</h2><button type="button" className="secondary" onClick={refresh} disabled={refreshing}>{refreshing ? t('Refreshing…') : t('Refresh log')}</button></div>
    {refreshError && <p role="alert" className="error">{t(refreshError)}</p>}
    <p className="muted">{t("Simulated credits · {day} · {timezone}. Credits carry no monetary cost.", { day: period.day, timezone })}</p>
    <div className="budget-grid">
      {profiles.map((profile) => <article key={profile.id}>
        <strong>{t(profile.name)}</strong>
        <Budget label={t("Daily")} used={profile.spend.daily} cap={profile.dailyCap} />
        <Budget label={t("Monthly")} used={profile.spend.monthly} cap={profile.monthlyCap} />
      </article>)}
    </div>
    <div className="form-row"><h3>{t("Audit trail")}</h3><label>{t("Event filter")}<select value={filter} onChange={(event) => setFilter(event.target.value)}>
      <option value="all">{t("All events")}</option><option value="denied">{t("Blocked")}</option>
      <option value="pending_approval">{t("Pending approval")}</option><option value="rate_limited">HTTP 429</option><option value="failover">{t("Successful failovers")}</option>
    </select></label></div>
    <p className="muted">{t("Latest {count} gateway events.", { count: events.length })}</p>
    {shown.length ? <ol className="trace gateway-events">
      {shown.map((event) => <li key={event.id}>
        <div className="gateway-event-line">
          <span className={'pill ' + event.decision}>{event.fallback && event.decision === 'allowed' ? t('Fallback') : t(decisions[event.decision])}</span>
          <strong>{t(agentNames[event.agent] ?? (event.agent === 'operator' ? 'Local operator' : event.agent))}</strong><code>{event.action}</code>
          <time dateTime={event.at}>{new Date(event.at).toLocaleString(locale, { timeZone: timezone })}</time>
        </div>
        <p>{t(event.detail)}{event.model && ` · ${event.model}`}{event.credits && ` · ${t("{count} credits", { count: event.credits })}`}</p>
        {event.taskId && visibleTasks.some(({ id }) => id === event.taskId) && <a href="#audit" onClick={() => onTask(event.taskId)}>{t("Open task trace")}</a>}
      </li>)}
    </ol> : <p className="empty">{t("No events match this filter.")}</p>}
  </section>;
}
