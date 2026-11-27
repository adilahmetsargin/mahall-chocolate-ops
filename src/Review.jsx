import React, { useState } from 'react';
import { dollars } from './Catalog.jsx';

const labels = {
  pending_approval: 'Pending approval', approved: 'Approved', rejected: 'Rejected', stale: 'Stale',
};

export function ApprovalQueue({ approvals, onDecide }) {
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
    <div className="form-row"><h2>Approval queue</h2><span>{approvals.filter(({ status }) => status === 'pending_approval').length} pending</span></div>
    <p className="muted">Publishing runs as a local simulation. Approved price changes update the local catalog.</p>
    {error && <p role="alert" className="error">{error}</p>}
    {approvals.length === 0 && <p className="empty">Ask to schedule a Reel or propose a new catalog price to create an approval request.</p>}
    <ol className="review-list">
      {approvals.map(({ id, action, payload, status, detail }) => <li key={id}>
        <div className="form-row"><h3>{action === 'change_price' ? 'Catalog price change' : 'Publishing simulation'}</h3>
          <span className={'pill ' + (status === 'approved' ? 'allowed' : status === 'pending_approval' ? status : 'denied')}>{labels[status]}</span>
        </div>
        {action === 'change_price' ? <>
          <p><strong>{payload.name} · {payload.grams} g</strong></p>
          <p>{dollars(payload.oldPriceCents)} → <strong>{dollars(payload.newPriceCents)}</strong></p>
        </> : <>
          <p><strong>{payload.platform} · {payload.title}</strong></p>
          <blockquote>{payload.caption}<br />{payload.hashtags.join(' ')}</blockquote>
        </>}
        {detail && <p className="muted">{detail}</p>}
        {status === 'pending_approval' && <div className="review-actions">
          <button className="primary" disabled={Boolean(busy)} onClick={() => decide(id, 'approve')}>{busy === id ? 'Saving…' : 'Approve'}</button>
          <button className="secondary" disabled={Boolean(busy)} onClick={() => decide(id, 'reject')}>Reject</button>
        </div>}
      </li>)}
    </ol>
  </section>;
}

export function Conversation({ context, onManage }) {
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
    <summary>Conversation context</summary>
    <p className="muted">Say “same product” to reuse the last product in this conversation. Starting a new conversation clears that reference.</p>
    {context.summary && <p className="context-summary">{context.summary}</p>}
    <p className="muted">{context.recent.length} recent task{context.recent.length === 1 ? '' : 's'} in context</p>
    <div className="review-actions">
      <button type="button" className="secondary" disabled={busy || !context.recent.length} onClick={() => manage('summarize')}>Summarize context</button>
      <button type="button" className="secondary" disabled={busy} onClick={() => manage('reset')}>New conversation</button>
    </div>
    {message && <p role={error ? 'alert' : 'status'}>{message}</p>}
  </details>;
}
