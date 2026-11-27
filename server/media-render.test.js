import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildTimeline, executable, parseEdit, renderMedia } from './media-render.js';

test('allocates the timeline evenly, spending more time on clips that have room', () => {
  const clips = [
    { still: false, duration: 5, start: 1, end: 2 },
    { still: false, duration: 7, start: 0, end: null },
    { still: true, start: 0, end: null },
  ];
  assert.deepEqual(buildTimeline(clips, 15), [1, 7, 7]);
  assert.throws(() => buildTimeline([{ ...clips[0], start: 5, end: null }], 15), /at least 0.25/);
});

test('rejects invalid trim points and mismatched file counts before rendering', () => {
  const edit = { title: '', duration: 15, x: 50, y: 50, cover: null, clips: [{ start: 2, end: 1 }] };
  assert.throws(() => parseEdit(JSON.stringify(edit), 1), /after its start/);
  assert.throws(() => parseEdit(JSON.stringify(edit), 2), /check the edit settings/);
});

test('renders a mixed export and a photo-only export with a real media engine', async (t) => {
  const ffmpeg = executable('FFMPEG_PATH', 'ffmpeg');
  const ffprobe = executable('FFPROBE_PATH', 'ffprobe');
  try {
    execFileSync(ffmpeg, ['-version'], { stdio: 'ignore' });
    execFileSync(ffprobe, ['-version'], { stdio: 'ignore' });
  } catch (error) {
    if (error.code === 'ENOENT') return t.skip('Install FFmpeg and FFprobe to verify file rendering.');
    throw error;
  }
  const cwd = await mkdtemp(join(tmpdir(), 'mahall-render-test-'));
  try {
    for (const name of ['mixed', 'photo-only']) await mkdir(join(cwd, name));
    const fixture = (args) => execFileSync(ffmpeg, ['-v', 'error', '-nostdin', ...args], { cwd });
    fixture(['-f', 'lavfi', '-i', 'color=c=brown:s=320x240:r=30', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '1.5', '-c:v', 'libx264', '-c:a', 'aac', 'clip.mp4']);
    fixture(['-f', 'lavfi', '-i', 'color=c=green:s=320x240', '-frames:v', '1', '-threads', '1', '-update', '1', 'photo.png']);
    const settings = { title: '', duration: 3, x: 20, y: 50, cover: null };
    const trim = { start: 0, end: null };
    await renderMedia(cwd, ['clip.mp4', 'photo.png'], 'photo.png', { ...settings, clips: [trim, trim] }, join(cwd, 'mixed'));
    await renderMedia(cwd, ['photo.png'], null, { ...settings, clips: [trim] }, join(cwd, 'photo-only'));
    for (const dir of ['mixed', 'photo-only']) {
      for (const [name, height] of [['reel.mp4', 1920], ['cover.jpg', 1920], ['feed.jpg', 1350]]) {
        const { streams, format } = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', join(cwd, dir, name)], { encoding: 'utf8' }));
        const video = streams.find(({ codec_type }) => codec_type === 'video');
        assert.equal(video.width, 1080);
        assert.equal(video.height, height);
        if (name === 'reel.mp4') {
          assert.ok(Math.abs(Number(format.duration) - 3) < .16);
          assert.equal(video.codec_name, 'h264');
          assert.ok(streams.some(({ codec_type }) => codec_type === 'audio'));
        }
      }
    }
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
