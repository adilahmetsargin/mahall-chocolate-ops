import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from './i18n.jsx';

const uploadTypes = '.mp4,.mov,.webm,.jpg,.jpeg,.png,.webp';
const photoTypes = '.jpg,.jpeg,.png,.webp';
const maxBytes = 48 * 1024 * 1024;
const headers = { 'X-Mahall-Media': '1' };
const names = { 'reel.mp4': 'Vertical Reel', 'cover.jpg': 'Story / Reel cover', 'feed.jpg': 'Feed photo' };

function usePreview(file) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return preview;
}

function isPhoto(file) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name);
}

export default function MediaStudio() {
  const { t } = useI18n();
  const [clips, setClips] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [focus, setFocus] = useState(null);
  const [duration, setDuration] = useState('15');
  const [title, setTitle] = useState('');
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [cover, setCover] = useState('');
  const [available, setAvailable] = useState(null);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const request = useRef(null);
  const previewFile = focus === 'photo' && photo ? photo : (clips.find(({ id }) => id === focus) ?? clips[0])?.file ?? photo;
  const preview = usePreview(previewFile);
  const hasPhoto = Boolean(photo) || clips.some(({ file }) => isPhoto(file));

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/media/status', { signal: controller.signal })
      .then((response) => response.json()).then(({ available: ready }) => setAvailable(ready))
      .catch((error) => { if (error.name !== 'AbortError') setAvailable(false); });
    fetch('/api/media/exports', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load local exports.');
        const exports = await response.json();
        setResults((current) => [...current, ...exports.filter(({ id }) => !current.some((item) => item.id === id))].slice(0, 12));
      })
      .catch((error) => { if (error.name !== 'AbortError') setNotice(error.message); });
    return () => {
      controller.abort();
      request.current?.abort();
    };
  }, []);

  function addFiles(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (files.length + clips.length > 6 || files.some(({ size }) => size > maxBytes)) {
      setNotice('Use up to six timeline files, 48 MB each.');
      return;
    }
    setNotice('');
    setClips([...clips, ...files.map((file) => ({ id: crypto.randomUUID(), file, start: '0', end: '' }))]);
  }

  function move(index, offset) {
    const next = [...clips];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setClips(next);
  }

  function trim(id, field, value) {
    setClips(clips.map((clip) => clip.id === id ? { ...clip, [field]: value } : clip));
  }

  async function run(event) {
    event.preventDefault();
    if (request.current || (!clips.length && !photo)) return;
    const timeline = clips.length ? clips : [{ file: photo, start: '0', end: '' }];
    const form = new FormData();
    form.append('edit', JSON.stringify({
      title, duration: Number(duration), x, y,
      cover: hasPhoto || cover === '' ? null : Number(cover),
      clips: timeline.map(({ start, end }) => ({ start: Number(start), end: end === '' ? null : Number(end) })),
    }));
    for (const { file } of timeline) form.append('clips', file);
    if (photo && clips.length) form.append('photo', photo);
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/media/exports', { method: 'POST', headers, body: form, signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setResults((current) => [result, ...current].slice(0, 12));
    } catch (error) {
      if (error.name !== 'AbortError') setNotice(error.message || 'The export could not be created.');
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  async function deleteExport(id) {
    try {
      const response = await fetch('/api/media/exports/' + id, { method: 'DELETE', headers });
      if (!response.ok) throw new Error('Could not delete the local export.');
      setResults((current) => current.filter((item) => item.id !== id));
    } catch (error) {
      setNotice(error.message);
    }
  }

  const objectPosition = `${x}% ${y}%`;
  return <section className="panel studio" id="media" aria-labelledby="media-title">
    <h2 id="media-title">{t("Media Studio")}</h2>
    <p>{t("Turn phone footage into a vertical Reel, a cover, and a feed photo.")}</p>
    <p className="muted">{t("Each render creates one Reel from your timeline in order. You can choose the clips and trim points.")}</p>
    {available === false && <p className="notice" role="status">{t("The local media engine is unavailable. Install FFmpeg and FFprobe, then restart the server.")}</p>}
    <div className="studio-layout">
      <form onSubmit={run} className="studio-editor">
        <fieldset disabled={busy}>
          <label>{t("Add clips or photos")}<input type="file" multiple accept={uploadTypes} onChange={addFiles} /></label>
          <label>{t("Cover photo (optional)")}<input type="file" accept={photoTypes} onChange={(event) => {
            const file = event.target.files[0];
            event.target.value = '';
            if (!file) return;
            if (!isPhoto(file) || file.size > maxBytes) {
              setNotice('Choose a JPEG, PNG, or WebP photo up to 48 MB.');
              return;
            }
            setNotice('');
            setPhoto(file);
            setFocus('photo');
          }} /></label>
          {photo && <div className="studio-buttons">
            <button type="button" onClick={() => setFocus('photo')}>{photo.name}</button>
            <button type="button" onClick={() => setPhoto(null)}>{t("Remove cover photo")}</button>
          </div>}
          {clips.length > 0 && <ol className="studio-timeline" aria-label={t("Clip order")}>
            {clips.map(({ id, file, start, end }, index) => <li key={id}>
              <div className="studio-buttons">
                <button type="button" aria-pressed={previewFile === file} onClick={() => setFocus(id)}>{index + 1}. {file.name}</button>
                <button type="button" aria-label={t("Move {file} earlier", { file: file.name })} disabled={index === 0} onClick={() => move(index, -1)}>{t("Earlier")}</button>
                <button type="button" aria-label={t("Move {file} later", { file: file.name })} disabled={index === clips.length - 1} onClick={() => move(index, 1)}>{t("Later")}</button>
                <button type="button" aria-label={t("Remove {file}", { file: file.name })} onClick={() => setClips(clips.filter((clip) => clip.id !== id))}>{t("Remove")}</button>
              </div>
              {!isPhoto(file) && <div className="studio-fields">
                <label>{t("Start (sec)")}<input type="number" step=".01" min="0" max="3600" value={start} required onChange={(event) => trim(id, 'start', event.target.value)} /></label>
                <label>{t("End (sec)")}<input type="number" step=".01" min="0" max="3600" value={end} placeholder={t("End of clip")} onChange={(event) => trim(id, 'end', event.target.value)} /></label>
              </div>}
            </li>)}
          </ol>}
          <div className="studio-fields">
            <label>{t("Target length (sec)")}<input type="number" min="3" max="60" value={duration} required onChange={(event) => setDuration(event.target.value)} /></label>
            <label>{t("Cover frame (sec)")}<input type="number" min="0" max="60" step=".1" value={cover} disabled={hasPhoto} placeholder={hasPhoto ? t('Uses a photo') : t('Middle of Reel')} onChange={(event) => setCover(event.target.value)} /></label>
          </div>
          <label>{t("Text overlay (optional)")}<input value={title} maxLength={70} onChange={(event) => setTitle(event.target.value)} placeholder={t("e.g. Pistachio Chocolate")} /></label>
          <div className="studio-fields">
            <label>{t("Horizontal crop")}<input type="range" min="0" max="100" value={x} onChange={(event) => setX(Number(event.target.value))} /></label>
            <label>{t("Vertical crop")}<input type="range" min="0" max="100" value={y} onChange={(event) => setY(Number(event.target.value))} /></label>
          </div>
          <button className="primary" disabled={available === false || (!clips.length && !photo)}>{busy ? t('Rendering…') : t('Render exports')}</button>
        </fieldset>
        {busy && <p role="status" className="muted">{t("Uploading and rendering locally. Keep this tab open.")}</p>}
        {notice && <p role="alert" className="error">{t(notice)}</p>}
      </form>
      <aside className="studio-preview" aria-label={t("Crop preview")}>
        <div className="studio-frame">
          {preview && previewFile ? isPhoto(previewFile)
            ? <img src={preview} alt={t("Source crop preview")} style={{ objectPosition }} />
            : <video key={preview} src={preview} controls playsInline preload="metadata" aria-label={t("Source crop preview")} style={{ objectPosition }} />
            : <span>{t("9:16 preview")}</span>}
          {preview && title && <span className="studio-overlay">{title}</span>}
        </div>
        <p className="muted">{t("Source preview · crop applies to all exports")}</p>
      </aside>
    </div>
    {results.map(({ id, files, duration: seconds }) => <article className="studio-result" key={id}>
      <div className="form-row"><h3>{t("Exports · {seconds} sec", { seconds })}</h3><button type="button" onClick={() => deleteExport(id)}>{t("Delete local files")}</button></div>
      <div className="studio-downloads">
        {files.map(({ name, url }) => <div key={name}>
          {name === 'reel.mp4' ? <video controls playsInline preload="metadata" src={url} aria-label={t(names[name])} /> : <img src={url} alt={t(names[name])} />}
          <a href={url + '?download=1'} download={name}>{t("Download {name}", { name: t(names[name]) })}</a>
        </div>)}
      </div>
    </article>)}
  </section>;
}
