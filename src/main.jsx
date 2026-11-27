import React, { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Catalog from './Catalog.jsx';
import TaskResults from './TaskResults.jsx';
import './style.css';

const Atelier = lazy(() => import('./Atelier.jsx'));

const examples = [
  'Pazar için fıstıklı ve tuzlu bitter çikolataya üretim planı çıkar, bir etiket fikri ve 20 saniyelik bir Reel hazırla.',
  '80 g tuzlu bitter bar için 15 saniyelik TikTok hazırla.',
  'Fındıklı çikolata için bir YouTube Shorts taslağı yaz.',
];

async function api(path, options) {
  const response = await fetch('/api' + path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function App() {
  const [workspace, setWorkspace] = useState({ agents: [], tasks: [], catalog: [] });
  const [selected, setSelected] = useState(null);
  const [agent, setAgent] = useState(null);
  const [brief, setBrief] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/workspace').then(setWorkspace).catch(() => setError('Yerel API’ye ulaşılamadı. Sunucunun çalıştığını kontrol et.'));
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
        body: JSON.stringify({ brief }),
      });
      setWorkspace((current) => ({ ...current, tasks: [task, ...current.tasks].slice(0, 30) }));
      setSelected(task.id);
      setBrief('');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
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

  const task = workspace.tasks.find(({ id }) => id === selected) ?? workspace.tasks[0];
  const draft = task?.draft;
  const chosenAgent = workspace.agents.find(({ id }) => id === agent);
  const toggleAgent = (id) => setAgent((current) => current === id ? null : id);

  return <>
    <header className="top"><div className="top-inner">
      <a className="wordmark" href="#overview"><span className="mark">M</span><span>MAHALL<small>CHOCOLATE</small></span></a>
      <nav aria-label="Panel"><a href="#office">Ajan ofisi</a><a href="#console">Görev konsolu</a><a href="#audit">Gateway</a><a href="#catalog">Katalog</a></nav>
      <span className="mode"><i /> Yerel demo</span>
    </div></header>
    <main id="overview">
      <section className="hero">
        <div><p className="eyebrow">MAHALL CHOCOLATE / ÇALIŞMA ALANI</p><h1>Operasyon Stüdyosu<span>.</span></h1><p>Pazar hazırlığını, çikolata ambalajını ve telefonla çekeceğin kısa videoları tek brief’te planla.</p></div>
        <div className="hero-detail" aria-hidden="true"><div className="chocolate">{Array.from({ length: 9 }, (_, index) => <b key={index} />)}</div></div>
      </section>
      <section id="office" aria-labelledby="office-title">
        <div className="section-head"><h2 id="office-title">Ajan ofisi</h2><span>{workspace.agents.filter((item) => item.active).length} ajan devrede</span></div>
        <Suspense fallback={<p role="status">Atölye yükleniyor…</p>}>
          <Atelier agents={workspace.agents} selected={agent} onSelect={toggleAgent} task={task} />
        </Suspense>
        <div className="office">{workspace.agents.map((item) =>
          <button className="agent" key={item.id} type="button" aria-pressed={agent === item.id} onClick={() => toggleAgent(item.id)}>
            <span className="agent-top"><span className="symbol" aria-hidden="true">{item.icon}</span><span className={item.active ? 'pill active' : 'pill'}>{item.active ? 'Devrede' : 'Planlandı'}</span></span>
            <strong>{item.name}</strong><span>{item.role}</span>
          </button>)}</div>
        {chosenAgent && <div className="agent-detail"><strong>{chosenAgent.name}</strong><span>{chosenAgent.tools?.length ? 'İzinli işlem · ' + chosenAgent.tools.join(', ') : 'Araç izni yok.'}</span></div>}
      </section>
      <div className="columns">
        <section id="console" className="panel">
          <h2>Görev konsolu</h2>
          <form onSubmit={submit}>
            <label htmlFor="brief">Görev brief’i</label>
            <textarea id="brief" rows="3" maxLength={2000} value={brief} onChange={(event) => setBrief(event.target.value)} placeholder="Pazar planı, ambalaj fikri veya video taslağı iste…" />
            <div className="form-row"><button className="primary" disabled={busy || !brief.trim()}>{busy ? 'Çalışıyor…' : 'Görevi çalıştır'}</button><span>API çağrısı yok</span></div>
          </form>
          {error && <p role="alert" className="error">{error}</p>}
          <details className="examples" open={!task}><summary>Örnek brief’ler</summary>
            {examples.map((example) => <button type="button" key={example} onClick={() => setBrief(example)}>{example}</button>)}
          </details>
          {task?.deferred?.length > 0 && <p className="notice">Bu brief’in {task.deferred.map((id) => workspace.agents.find((item) => item.id === id)?.name ?? id).join(' ve ')} bölümü sonraki sürümde çalışacak.</p>}
          {task?.publishRequested && <p className="notice">Yayın talebi Gateway tarafından engellendi.</p>}
          <TaskResults marketPlan={task?.marketPlan} creative={task?.creative} />
          {draft && <article className="draft" aria-live="polite">
            <span className="eyebrow">{draft.platform} · {draft.duration} saniye</span><h3>{draft.title}</h3>
            <blockquote>{draft.hook}</blockquote>
            {draft.handoff && <p className="muted">{draft.handoff}</p>}
            <ol>{draft.shots.map(([time, shot]) => <li key={time}><strong>{time}</strong><span>{shot}</span></li>)}</ol>
            <p>{draft.caption}</p><p className="tags">{draft.hashtags.join(' ')}</p>
          </article>}
        </section>
        <aside id="audit" className="panel audit">
          <h2>Gateway günlüğü</h2>
          <p className="muted">Seçili görevin işlem ve izin kararları.</p>
          {task && <label>Görev geçmişi<select aria-label="Görev geçmişi" value={task.id} onChange={(event) => setSelected(event.target.value)}>
            {workspace.tasks.map((item) => <option value={item.id} key={item.id}>{item.brief.slice(0, 70)}</option>)}
          </select></label>}
          {task ? <ol className="trace">{task.trace.map((step, index) => <li key={index}>
            <span className={'pill ' + step.decision}>{({ allowed: 'İzin verildi', denied: 'Engellendi', deferred: 'Ertelendi' })[step.decision]}</span>
            <strong>{workspace.agents.find((item) => item.id === step.agent)?.name ?? step.agent}</strong>
            <code>{step.action}</code><p>{step.detail}</p>
          </li>)}</ol> : <p className="empty">İlk brief çalıştığında işlem adımları burada görünür.</p>}
        </aside>
      </div>
      {workspace.catalog.length > 0 && <Catalog products={workspace.catalog} onSave={saveProduct} />}
    </main>
    <footer>Mahall Chocolate <span>Operasyon Stüdyosu · Yerel prototip</span></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
