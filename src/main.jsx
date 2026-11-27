import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useI18n, LanguageProvider } from './i18n.jsx';
import { createRoot } from 'react-dom/client';
import Catalog from './Catalog.jsx';
import TaskResults from './TaskResults.jsx';
import MediaStudio from './MediaStudio.jsx';
import OfficeOverview from './OfficeOverview.jsx';
import { AgentProfile, decisions, GatewayMonitor } from './Gateway.jsx';
import { ApprovalQueue, Conversation } from './Review.jsx';
import './style.css';

const Atelier = lazy(() => import('./Atelier.jsx'));

const sections = [
  ['office', 'Agent office'],
  ['team', 'Team'],
  ['console', 'Task console'],
  ['media', 'Media Studio'],
  ['approvals', 'Approvals'],
  ['gateway', 'Gateway'],
  ['catalog', 'Catalog'],
];

function currentSection() {
  const hash = window.location.hash.slice(1);
  if (hash === 'audit') return 'console';
  return sections.some(([id]) => id === hash) ? hash : 'office';
}

const examples = [
  'For the farmers market, create a prep plan for pistachio and salted dark chocolate, a label concept, and a 20-second Reel.',
  'Create a 15-second TikTok for an 80 g salted dark chocolate bar.',
  'Draft a YouTube Short for hazelnut chocolate.',
];

async function api(path, options) {
  const response = await fetch('/api' + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'The local API returned an unexpected response.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function App() {
  const { t, language, setLanguage } = useI18n();
  const [section, setSection] = useState(currentSection);
  const [workspace, setWorkspace] = useState({ gateway: null, tasks: [], catalog: [] });
  const [selected, setSelected] = useState(null);
  const [agent, setAgent] = useState(null);
  const profileDialog = useRef(null);
  const [brief, setBrief] = useState('');
  const [simulate429Agent, setSimulate429Agent] = useState('');
  const agents = workspace.gateway?.profiles ?? workspace.agents ?? [];
  const [gatewayError, setGatewayError] = useState('');
  const staleBackend = Boolean(workspace.agents && !workspace.gateway);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function navigate() {
      setSection(currentSection());
      setAgent(null);
      window.scrollTo({ top: 0 });
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    api('/workspace').then(setWorkspace).catch(() => setError('Could not reach the local API. Check that the server is running.'));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      if (!document.hidden) refreshGateway(controller.signal).catch(() => {});
    }, 10000);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy || !brief.trim()) return;
    setBusy(true);
    setError('');
    try {
      const task = await api('/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief, language, simulate429Agent: simulate429Agent || null }),
      });
      setWorkspace((current) => ({ ...current, tasks: [task, ...current.tasks].slice(0, 30) }));
      setSelected(task.id);
      setBrief('');
      setSimulate429Agent('');
      if (workspace.gateway) {
        try {
          await Promise.all([refreshGateway(), workspace.context && refreshReview()]);
        } catch (failure) {
          setGatewayError(failure.status === 404
            ? 'Task saved. Restart the local API and reload the page to reconnect Gateway.'
            : 'Task saved. Gateway could not refresh. Use Refresh log to try again.');
        }
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function refreshGateway(signal) {
    const gateway = await api('/gateway', { signal });
    setWorkspace((current) => ({ ...current, gateway }));
    setGatewayError('');
  }

  async function refreshReview() {
    const review = await api('/review');
    setWorkspace((current) => ({ ...current, ...review }));
  }

  async function decideApproval(id, decision) {
    const { approval, catalog } = await api('/approvals/' + id + '/decision', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision }),
    });
    setWorkspace((current) => ({
      ...current, catalog,
      approvals: current.approvals.map((item) => item.id === id ? approval : item),
    }));
    refreshGateway().catch(() => {});
  }

  async function manageContext(action) {
    const context = await api('/context', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
    });
    setWorkspace((current) => ({ ...current, context }));
    if (action === 'reset') {
      setSelected(null);
      setBrief('');
      setSimulate429Agent('');
    }
    refreshGateway().catch(() => {});
  }

  async function saveAgent(id, settings) {
    const gateway = await api('/gateway/profiles/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    setWorkspace((current) => ({ ...current, gateway }));
  }

  async function saveProduct(id, update) {
    const product = await api('/catalog/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    });
    setWorkspace((current) => ({
      ...current,
      catalog: current.catalog.map((item) => item.id === id ? product : item),
    }));
  }

  const task = workspace.tasks.find(({ id }) => id === selected)
    ?? workspace.tasks.find((item) => !workspace.context || item.contextId === workspace.context.id);
  const draft = task?.draft;
  const chosenAgent = agents.find(({ id }) => id === agent);
  useEffect(() => {
    const dialog = profileDialog.current;
    if (chosenAgent && workspace.gateway && !dialog.open) dialog.showModal();
    if (!chosenAgent && dialog.open) dialog.close();
  }, [chosenAgent, workspace.gateway]);

  return <>
    <header className="top"><div className="top-inner">
      <a className="wordmark" href="#overview"><span className="mark">M</span><span>MAHALL<small>CHOCOLATE</small></span></a>
      <nav aria-label={t("Panel")}>{sections.map(([id, label]) =>
        <a key={id} href={'#' + id} aria-current={section === id ? 'page' : undefined}>{t(label)}</a>
      )}</nav>
      <div className="header-settings">
        <span className="mode"><i />{t("Local demo")}</span>
        <select aria-label={t("Language")} value={language} onChange={(event) => setLanguage(event.target.value)}>
          <option value="en" lang="en">English</option><option value="tr" lang="tr">Türkçe</option>
        </select>
      </div>
    </div></header>
    <main className={section === 'office' ? 'office-home' : 'workspace-page'}>
      {section !== 'console' && error && !workspace.agents && <p className="notice" role="status">{t(error)}</p>}
      <div hidden={section !== 'media'}><MediaStudio /></div>
      {section === 'office' && <section aria-labelledby="office-title">
        <div className="office-heading">
          <div><p className="eyebrow">{t("MAHALL CHOCOLATE / WORKSPACE")}</p><h1 id="office-title">{t("Agent office")}</h1></div>
          <div className="office-heading-actions">
            <span>{t("{count} agents enabled", { count: agents.filter((item) => item.active).length })}</span>
            <a className="primary" href="#console">{t("Open task console")}</a>
          </div>
        </div>
        <div className="office-layout">
          <div className="office-stage">
            <Suspense fallback={<p className="office-loading" role="status">{t("Loading the atelier…")}</p>}>
              <Atelier agents={agents} selected={agent} onSelect={setAgent} task={task} />
            </Suspense>
          </div>
          <OfficeOverview approvals={workspace.approvals ?? []} events={workspace.gateway?.events ?? []}
            agents={agents} timezone={workspace.gateway?.timezone} />
        </div>
      </section>}
      {section === 'team' && <section aria-labelledby="team-title">
        <div className="office-heading"><h1 id="team-title">{t('Team')}</h1></div>
        <div className="office">{agents.map((item) =>
          <button className="agent team-card" key={item.id} type="button" onClick={() => setAgent(item.id)} disabled={!workspace.gateway}>
            <span className={'team-portrait ' + item.id} aria-hidden="true"><span className="team-avatar"><span /></span></span>
            <span className="agent-top"><strong>{t(item.name)}</strong><span className="pill active">{t('Enabled')}</span></span>
            <span className="team-role">{t(item.role)}</span>
            <span>{t('Open profile')}</span>
          </button>)}</div>
      </section>}
      <dialog ref={profileDialog} className="profile-dialog" aria-label={t('Agent profile')} onClose={() => setAgent(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        {chosenAgent && workspace.gateway && <div>
          <button type="button" className="secondary dialog-close" onClick={() => profileDialog.current.close()}>{t('Close')}</button>
          <AgentProfile key={chosenAgent.id} profile={chosenAgent} models={workspace.gateway.models} onSave={saveAgent} />
        </div>}
      </dialog>
      {section === 'console' && <div className="columns">
        <section id="console" className="panel">
          <h2>{t("Task console")}</h2>
          {staleBackend && <p className="notice" role="status">{t("Gateway requires the updated local API. Stop the API server, restart it from the project folder, and reload this page.")}</p>}
          {gatewayError && <p className="notice" role="status">{t(gatewayError)}</p>}
          <form onSubmit={submit}>
            <label htmlFor="brief">{t("Task brief")}</label>
            <textarea id="brief" rows="3" maxLength={2000} value={brief} onChange={(event) => setBrief(event.target.value)} placeholder={t("Ask for a market plan, packaging concept, or video draft…")} />
            {workspace.gateway && <details className="gateway-simulation">
              <summary>{t("Demo controls")}</summary>
              <label>{t("Simulate primary model HTTP 429")}<select value={simulate429Agent} onChange={(event) => setSimulate429Agent(event.target.value)}>
                <option value="">{t("Off")}</option>
                {agents.map(({ id, name }) => <option value={id} key={id}>{t(name)}</option>)}
              </select></label>
            </details>}
            <div className="form-row"><button className="primary" disabled={busy || !brief.trim()}>{busy ? t('Running…') : t('Run task')}</button><span>{t("No external API calls")}</span></div>
          </form>
          {workspace.context && <Conversation context={workspace.context} onManage={manageContext} />}
          {error && <p role="alert" className="error">{t(error)}</p>}
          <details className="examples" open={!task}><summary>{t("Sample briefs")}</summary>
            {examples.map((example) => <button type="button" key={example} onClick={() => setBrief(t(example))}>{t(example)}</button>)}
          </details>
          {task?.deferred?.length > 0 && <p className="notice">{t("This saved brief deferred {agents}.", { agents: task.deferred.map((id) => t(agents.find((item) => item.id === id)?.name ?? id)).join(", ") })}</p>}
          {task?.approvalIds?.length > 0 && <p className="notice"><a href="#approvals">{t("Review this task’s approval requests")}</a></p>}
          {task?.publishRequested && !task.trace.some(({ decision, action }) => decision === 'pending_approval' && action === 'schedule_post')
            && <p className="notice">{t("The gateway blocked the publishing request.")}</p>}
          {task?.trace.some(({ decision, action }) => decision === 'denied' && action !== 'schedule_post') && <p className="notice">{t("The gateway blocked one or more task steps. Open the task trace for details.")}</p>}
          <TaskResults marketPlan={task?.marketPlan} creative={task?.creative} />
          {draft && <article className="draft" lang={task.language ?? "en"} aria-live="polite">
            <span className="eyebrow">{draft.platform} · {t("{count} seconds", { count: draft.duration })}</span><h3>{draft.title}</h3>
            <blockquote>{draft.hook}</blockquote>
            {draft.handoff && <p className="muted">{draft.handoff}</p>}
            <ol>{draft.shots.map(([time, shot]) => <li key={time}><strong>{time}</strong><span>{shot}</span></li>)}</ol>
            <p>{draft.caption}</p><p className="tags">{draft.hashtags.join(' ')}</p>
          </article>}
        </section>
        <aside id="audit" className="panel audit">
          <h2>{t("Task trace")}</h2>
          <p className="muted">{t("Operations and permission decisions for the selected task.")}</p>
          {workspace.tasks.length > 0 && <label>{t("Task history")}<select aria-label={t("Task history")} value={task?.id ?? ''} onChange={(event) => setSelected(event.target.value)}>
            {!task && <option value="">{t("Select a saved task")}</option>}
            {workspace.tasks.map((item) => <option value={item.id} key={item.id}>{item.brief.slice(0, 70)}</option>)}
          </select></label>}
          {task ? <ol className="trace">{task.trace.map((step, index) => <li key={index}>
            <span className={'pill ' + step.decision}>{step.fallback && step.decision === 'allowed' ? t('Fallback') : t(decisions[step.decision])}</span>
            <strong>{t(agents.find((item) => item.id === step.agent)?.name ?? step.agent)}</strong>
            <code>{step.action}</code><p>{t(step.detail)}{step.model && ` · ${step.model}`}</p>
          </li>)}</ol> : <p className="empty">{t("Run a brief to see its activity here.")}</p>}
        </aside>
      </div>}
      {section === 'approvals' && <ApprovalQueue approvals={workspace.approvals ?? []} onDecide={decideApproval} />}
      {section === 'gateway' && <GatewayMonitor gateway={workspace.gateway} onTask={setSelected} visibleTasks={workspace.tasks} onRefresh={refreshGateway} />}
      {section === 'catalog' && <Catalog products={workspace.catalog} onSave={saveProduct} />}
    </main>
    <footer>Mahall Chocolate <span>{t("Ops Studio · Local prototype")}</span></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<LanguageProvider><App /></LanguageProvider>);
