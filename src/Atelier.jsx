import React, { useEffect, useRef, useState } from 'react';
import { rooms, mountAtelier } from './atelier-scene.js';

const decisions = { allowed: 'İzin verildi', denied: 'Engellendi', deferred: 'Ertelendi' };

export default function Atelier({ agents, selected, onSelect, task }) {
  const host = useRef(null);
  const scene = useRef(null);
  const select = useRef(onSelect);
  const [labels, setLabels] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [replay, setReplay] = useState(0);
  const [progress, setProgress] = useState(null);
  const currentIndex = progress?.taskId === task?.id ? progress?.index ?? 0 : 0;
  const trace = task?.trace ?? [];
  const step = trace[currentIndex];
  const playing = Boolean(step) && (progress?.taskId !== task?.id || progress.playing);
  const working = playing && step.decision === 'allowed';

  useEffect(() => { select.current = onSelect; }, [onSelect]);

  useEffect(() => {
    try {
      const mounted = mountAtelier(host.current, (id) => select.current(id), setLabels);
      scene.current = mounted;
      return () => {
        scene.current = null;
        mounted.dispose();
      };
    } catch (error) {
      console.warn('Atölye görünümü açılamadı.', error);
      setUnavailable(true);
    }
  }, []);

  useEffect(() => {
    setProgress(null);
    if (!task?.trace.length) return;
    let index = 0;
    let timer;
    function playStep() {
      const duration = task.trace[index].decision === 'allowed' ? 3200 : 1300;
      timer = window.setTimeout(() => {
        if (index === task.trace.length - 1) {
          setProgress({ taskId: task.id, index, playing: false });
          return;
        }
        index += 1;
        setProgress({ taskId: task.id, index, playing: true });
        playStep();
      }, duration);
    }
    playStep();
    return () => window.clearTimeout(timer);
  }, [task, replay]);

  useEffect(() => {
    scene.current?.highlight(selected, step, working);
  }, [selected, step, working]);

  return <div className="atelier">
    <div className="atelier-view">
      <div className="atelier-canvas" ref={host} />
      {unavailable && <p className="atelier-fallback">3D görünüm kullanılamıyor. Odaları aşağıdaki kartlardan seçebilirsin.</p>}
      {labels && rooms.map((room) => {
        const agent = agents.find(({ id }) => id === room.id);
        return <button type="button" key={room.id} className="room-label" style={labels[room.id]}
          aria-pressed={selected === room.id} onClick={() => onSelect(room.id)}>
          {room.title}
          <span>{playing && step.agent === room.id ? working ? 'Görev başında' : decisions[step.decision] : agent?.active ? 'Devrede' : 'Planlandı'}</span>
        </button>;
      })}
    </div>
    <div className="atelier-strip">
      <span role="status">{step
        ? `${currentIndex + 1}/${trace.length} · ${agents.find(({ id }) => id === step.agent)?.name ?? step.agent} · ${decisions[step.decision]}${playing ? '' : ' · Oynatma tamamlandı'}`
        : 'Görev çalıştırdığında adımlar burada görünür.'}</span>
      {step && <button type="button" onClick={() => { setProgress(null); setReplay((value) => value + 1); }}>Akışı yeniden oynat</button>}
    </div>
  </div>;
}
