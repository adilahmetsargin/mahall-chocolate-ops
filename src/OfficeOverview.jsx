import React from 'react';
import { useI18n } from './i18n.jsx';
import { decisions } from './Gateway.jsx';

export default function OfficeOverview({ approvals, events, agents, timezone }) {
  const { t, locale } = useI18n();
  const pending = approvals.filter(({ status }) => status === 'pending_approval');
  const agentNames = Object.fromEntries(agents.map(({ id, name }) => [id, name]));

  return <aside className="office-sidebar" aria-label={t('Office updates')}>
    <section className="office-rail-card">
      <div className="office-rail-heading">
        <h2>{t('Approval queue')}</h2>
        <span className={pending.length ? 'pill pending_approval' : 'pill'}>{pending.length}</span>
      </div>
      {pending.length ? <ul className="office-approvals">
        {pending.slice(0, 3).map(({ id, action, payload }) => <li key={id}>
          <strong>{t(action === 'change_price' ? 'Catalog price change' : 'Publishing simulation')}</strong>
          <span>{t(payload.name ?? payload.title)}</span>
        </li>)}
      </ul> : <p className="muted">{t('No actions are waiting for approval.')}</p>}
      <a className="office-text-link" href="#approvals">{t('Open approval queue')}</a>
    </section>

    <section className="office-rail-card office-activity">
      <div className="office-rail-heading"><h2>{t('Recent activity')}</h2>
        <a className="office-text-link" href="#gateway">{t('Audit trail')}</a>
      </div>
      {events.length ? <ol>
        {events.slice(0, 7).map((event) => <li key={event.id}>
          <span aria-hidden="true" className={'office-event-dot ' + event.decision} />
          <div>
            <strong>{t(agentNames[event.agent] ?? (event.agent === 'operator' ? 'Local operator' : event.agent))}</strong>
            <p>{t(event.detail)}</p>
            <div className="office-event-meta">
              <span>{t(event.fallback && event.decision === 'allowed' ? 'Fallback' : decisions[event.decision])}</span>
              <time dateTime={event.at}>{new Date(event.at).toLocaleString(locale, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' })}</time>
            </div>
          </div>
        </li>)}
      </ol> : <p className="muted">{t('Run a task to see its steps here.')}</p>}
    </section>
  </aside>;
}
