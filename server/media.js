import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, mkdir, rm, rename, readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import express from 'express';
import multer from 'multer';
import { MediaError, executable, outputs, parseEdit, renderMedia } from './media-render.js';

const root = resolve(process.env.MEDIA_PATH || 'data/media');
const maxSize = 48 * 1024 * 1024;
const exec = promisify(execFile);
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, done) => done(null, req.mediaTemporary),
    filename: (_req, _file, done) => done(null, randomUUID()),
  }),
  limits: { files: 7, fileSize: maxSize, fields: 1, fieldSize: 8 * 1024, parts: 9 },
}).fields([{ name: 'clips', maxCount: 6 }, { name: 'photo', maxCount: 1 }]);
const receive = promisify(upload);
const validId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
let busy = false;

function localMutation(req, res, next) {
  if (req.get('X-Mahall-Media') !== '1') return res.status(403).json({ error: 'Open Media Studio from the local panel.' });
  return next();
}

export const media = express.Router();

media.get('/status', async (_req, res) => {
  try {
    await Promise.all([
      exec(executable('FFMPEG_PATH', 'ffmpeg'), ['-version'], { timeout: 5000 }),
      exec(executable('FFPROBE_PATH', 'ffprobe'), ['-version'], { timeout: 5000 }),
    ]);
    res.json({ available: true });
  } catch {
    res.json({ available: false });
  }
});

media.get('/exports', async (_req, res) => {
  let directories;
  try {
    directories = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return res.json([]);
    throw error;
  }
  const exports = await Promise.all(directories
    .filter((entry) => entry.isDirectory() && validId.test(entry.name))
    .map(async ({ name }) => {
      try {
        return JSON.parse(await readFile(join(root, name, 'export.json'), 'utf8'));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    }));
  return res.json(exports.filter(Boolean).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12));
});

media.post('/exports', localMutation, async (req, res, next) => {
  if (busy) return res.status(429).json({ error: 'A render is already running. Try again when it finishes.' });
  busy = true;
  let temporary;
  let staging;
  try {
    temporary = await mkdtemp(join(tmpdir(), 'mahall-upload-'));
    req.mediaTemporary = temporary;
    await receive(req, res);
    const files = (req.files?.clips ?? []).map(({ filename }) => filename);
    const edit = parseEdit(req.body?.edit, files.length);
    await mkdir(root, { recursive: true });
    const id = randomUUID();
    staging = await mkdtemp(join(root, '.render-'));
    const result = await renderMedia(temporary, files, req.files?.photo?.[0]?.filename, edit, staging);
    const record = {
      id, ...result, createdAt: new Date().toISOString(),
      files: outputs.map((name) => ({ name, url: `/api/media/exports/${id}/${name}` })),
    };
    await writeFile(join(staging, 'export.json'), JSON.stringify(record));
    await rename(staging, join(root, id));
    staging = undefined;
    return res.status(201).json(record);
  } catch (error) {
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ error: 'Use up to six clips and one cover photo, with a maximum of 48 MB per file.' });
    }
    if (error instanceof MediaError) return res.status(error.status).json({ error: error.message });
    return next(error);
  } finally {
    try {
      await Promise.all([temporary, staging].filter(Boolean).map((path) => rm(path, { recursive: true, force: true })));
    } catch (error) {
      console.error('Could not remove temporary media files:', error.message);
    } finally {
      busy = false;
    }
  }
});

media.get('/exports/:id/:name', (req, res, next) => {
  const { id, name } = req.params;
  if (!validId.test(id) || !outputs.includes(name)) return res.sendStatus(404);
  if (req.query.download === '1') res.attachment(name);
  res.sendFile(join(root, id, name), (error) => {
    if (error && !res.headersSent) next(error.status === 404 ? undefined : error);
  });
});

media.delete('/exports/:id', localMutation, async (req, res) => {
  if (!validId.test(req.params.id)) return res.sendStatus(404);
  await rm(join(root, req.params.id), { recursive: true, force: true });
  return res.sendStatus(204);
});
