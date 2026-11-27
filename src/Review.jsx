import React, { useState } from 'react';
import { useI18n } from './i18n.jsx';
import { dollars } from './Catalog.jsx';

const labels = {
  pending_approval: 'Pending approval', approved: 'Approved', rejected: 'Rejected', stale: 'Stale',
};

export function ApprovalQueue({ approvals, onDecide }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  async function decide(id, decision) {
    setBusy(id);
    setError('');
    try { await onDecide(id, decision); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(null); }
  }

  return <section id="approvals" className="panel review-panel">
    <div className="form-row"><h2>{t("Approval queue")}</h2><span>{t("{count} pending", { count: approvals.filter(({ status }) => status === "pending_approval").length })}</span></div>
    <p className="muted">{t("Publishing runs as a local simulation. Approved price changes update the local catalog.")}</p>
    {error && <p role="alert" className="error">{t(error)}</p>}
    {approvals.length === 0 && <p className="empty">{t("Ask to schedule a Reel or propose a new catalog price to create an approval request.")}</p>}
    <ol className="review-list">
      {approvals.map(({ id, action, payload, status, detail }) => <li key={id}>
        <div className="form-row"><h3>{action === 'change_price' ? t('Catalog price change') : t('Publishing simulation')}</h3>
          <span className={'pill ' + (status === 'approved' ? 'allowed' : status === 'pending_approval' ? status : 'denied')}>{t(labels[status])}</span>
        </div>
        {action === 'change_price' ? <>
          <p><strong>{t(payload.name)} · {payload.grams} g</strong></p>
          <p>{dollars(payload.oldPriceCents, locale)} → <strong>{dollars(payload.newPriceCents, locale)}</strong></p>
        </> : <>
          <p><strong>{payload.platform} · {payload.title}</strong></p>
          <blockquote>{payload.caption}<br />{payload.hashtags.join(' ')}</blockquote>
        </>}
        {detail && <p className="muted">{t(detail)}</p>}
        {status === 'pending_approval' && <div className="review-actions">
          <button className="primary" disabled={Boolean(busy)} onClick={() => decide(id, 'approve')}>{busy === id ? t('Saving…') : t('Approve')}</button>
          <button className="secondary" disabled={Boolean(busy)} onClick={() => decide(id, 'reject')}>{t("Reject")}</button>
        </div>}
      </li>)}
    </ol>
  </section>;
}

export function Conversation({ context, onManage }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  async function manage(action) {
    setBusy(true);
    setMessage('');
    setError(false);
    try {
      await onManage(action);
      setMessage(action === 'reset' ? 'New conversation started.' : 'Context summarized.');
    } catch (failure) {
      setError(true);
      setMessage(failure.message);
    } finally { setBusy(false); }
  }
  return <details className="conversation">
    <summary>{t("Conversation context")}</summary>
    <p className="muted">{t("Say “same product” to reuse the last product in this conversation. Starting a new conversation clears that reference.")}</p>
    {context.summary && <p className="context-summary">{context.summary}</p>}
    <p className="muted">{t("{count} recent tasks in context", { count: context.recent.length })}</p>
    <div className="review-actions">
      <button type="button" className="secondary" disabled={busy || !context.recent.length} onClick={() => manage('summarize')}>{t("Summarize context")}</button>
      <button type="button" className="secondary" disabled={busy} onClick={() => manage('reset')}>{t("New conversation")}</button>
    </div>
    {message && <p role={error ? 'alert' : 'status'}>{t(message)}</p>}
  </details>;
}
