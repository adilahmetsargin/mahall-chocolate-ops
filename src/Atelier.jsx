import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from './i18n.jsx';
import { rooms, mountAtelier } from './atelier-scene.js';

import { decisions } from './Gateway.jsx';

export default function Atelier({ agents, selected, onSelect, task }) {
  const { t } = useI18n();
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
      console.warn('Could not load the 3D atelier.', error);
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
      {unavailable && <p className="atelier-fallback">{t("3D view is unavailable. Select an agent using the cards below.")}</p>}
      {labels && rooms.map((room) => {
        const agent = agents.find(({ id }) => id === room.id);
        return <button type="button" key={room.id} className="room-label" style={labels[room.id]}
          aria-pressed={selected === room.id} onClick={() => onSelect(room.id)}>
          {t(room.title)}
          <span>{playing && step.agent === room.id ? working ? t('Working') : t(decisions[step.decision]) : agent?.active ? t('Enabled') : t('Planned')}</span>
        </button>;
      })}
    </div>
    <div className="atelier-strip">
      <span role="status">{step
        ? `${currentIndex + 1}/${trace.length} · ${t(agents.find(({ id }) => id === step.agent)?.name ?? step.agent)} · ${t(decisions[step.decision])}${playing ? '' : ` · ${t('Playback complete')}`}`
        : t('Run a task to see its steps here.')}</span>
      {step && <button type="button" onClick={() => { setProgress(null); setReplay((value) => value + 1); }}>{t("Replay task")}</button>}
    </div>
  </div>;
}
