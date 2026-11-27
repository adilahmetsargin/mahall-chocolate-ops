import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile } from 'node:fs/promises';
import { join, isAbsolute, resolve } from 'node:path';

const exec = promisify(execFile);
const photoFormats = new Set(['png_pipe', 'jpeg_pipe', 'webp_pipe', 'mjpeg']);
const videoFormats = new Set(['mov', 'mp4', 'webm', 'matroska']);
const localInput = ['-protocol_whitelist', 'file',
  '-format_whitelist', 'mov,matroska,webm,jpeg_pipe,png_pipe,webp_pipe,mjpeg'];
export const outputs = ['reel.mp4', 'cover.jpg', 'feed.jpg'];

export class MediaError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function executable(key, name) {
  const path = process.env[key] || name;
  return path.includes('/') && !isAbsolute(path) ? resolve(path) : path;
}

async function command(key, name, args, cwd) {
  try {
    return await exec(executable(key, name), args, { cwd, timeout: 120_000, maxBuffer: 256 * 1024 });
  } catch (error) {
    if (error.code === 'ENOENT') throw new MediaError('Install FFmpeg and FFprobe, then restart the server. See the README for setup.', 503);
    if (error.killed) throw new MediaError('Media processing timed out. Try shorter clips.', 422);
    if (/No such filter.*drawtext/i.test(error.stderr || '')) {
      throw new MediaError('This FFmpeg build does not support text overlays. Clear the title or use a build with drawtext.', 422);
    }
    throw new MediaError('This file or edit could not be processed. Try a standard MP4, MOV, WebM, JPEG, PNG, or WebP file.', 422);
  }
}

const ffmpeg = (cwd, args) => command('FFMPEG_PATH', 'ffmpeg',
  ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-filter_threads', '2', '-filter_complex_threads', '2', ...args], cwd);

async function probe(cwd, file) {
  // Explicit demuxers and file-only input prevent playlists and network references.
  const { stdout } = await command('FFPROBE_PATH', 'ffprobe', [
    '-v', 'error', ...localInput,
    '-show_entries', 'format=format_name,duration:stream=codec_type,width,height',
    '-of', 'json', file,
  ], cwd);
  const { format, streams = [] } = JSON.parse(stdout);
  const formats = format?.format_name?.split(',') ?? [];
  const visual = streams.find((stream) => stream.codec_type === 'video');
  const still = formats.some((item) => photoFormats.has(item));
  const duration = Number(format?.duration);
  if (!visual || !visual.width || !visual.height || visual.width * visual.height > 40_000_000
    || (!still && (!formats.some((item) => videoFormats.has(item)) || !Number.isFinite(duration) || duration <= 0))) {
    throw new MediaError('Select a supported image or a video with a valid duration and resolution.');
  }
  return { still, duration, audio: !still && streams.some((stream) => stream.codec_type === 'audio') };
}

function number(value, min, max, message) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new MediaError(message);
  return value;
}

export function parseEdit(raw, fileCount) {
  let edit;
  try { edit = JSON.parse(raw); } catch { throw new MediaError('The edit settings are invalid.'); }
  if (!edit || !Array.isArray(edit.clips) || edit.clips.length !== fileCount || !fileCount) {
    throw new MediaError('Add at least one clip or photo and check the edit settings.');
  }
  if (typeof edit.title !== 'string' || edit.title.length > 70 || /[\r\n\x00-\x1f]/u.test(edit.title)) {
    throw new MediaError('Use a single-line title of up to 70 characters.');
  }
  const position = (value) => number(value, 0, 100, 'The crop position must be between 0 and 100.');
  const seconds = (value) => number(value, 0, 3600, 'Use valid trim points in seconds.');
  return {
    title: edit.title.trim(),
    duration: number(edit.duration, 3, 60, 'Choose a target duration from 3 to 60 seconds.'),
    x: position(edit.x), y: position(edit.y),
    cover: edit.cover === null ? null : number(edit.cover, 0, 60, 'Choose a valid cover timestamp.'),
    clips: edit.clips.map((clip) => {
      if (!clip || typeof clip !== 'object') throw new MediaError('The clip settings are invalid.');
      const start = seconds(clip.start);
      const end = clip.end === null ? null : seconds(clip.end);
      if (end !== null && end <= start) throw new MediaError('Clip end must be after its start.');
      return { start, end };
    }),
  };
}

export function buildTimeline(assets, target) {
  const available = assets.map(({ still, duration, start, end }) => {
    if (still) return target;
    return Math.min(end ?? duration, duration) - start;
  });
  if (available.some((length) => length < .25)) throw new MediaError('Each video selection needs at least 0.25 seconds.');
  let remaining = Math.min(target, available.reduce((sum, length) => sum + length, 0));
  const lengths = Array(assets.length).fill(0);
  // Fill short clips first, then share the remaining time equally.
  const shortestFirst = available.map((length, index) => ({ length, index })).sort((a, b) => a.length - b.length);
  for (const [position, { length, index }] of shortestFirst.entries()) {
    lengths[index] = Math.min(length, remaining / (assets.length - position));
    remaining -= lengths[index];
  }
  return lengths.map((length) => Math.floor(length * 30 + .000001) / 30);
}

function crop(width, height, edit) {
  return `scale=${width}:${height}:force_original_aspect_ratio=increase:force_divisible_by=2,crop=${width}:${height}:(iw-ow)*${edit.x / 100}:(ih-oh)*${edit.y / 100},setsar=1`;
}

export async function renderMedia(cwd, files, optionalPhoto, edit, destination) {
  const assets = [];
  for (const [index, file] of files.entries()) {
    const info = await probe(cwd, file);
    assets.push({ ...info, ...edit.clips[index], file });
  }
  if (optionalPhoto && !(await probe(cwd, optionalPhoto)).still) throw new MediaError('Choose a JPEG, PNG, or WebP cover photo.');

  const durations = buildTimeline(assets, edit.duration);
  const title = edit.title ? ',drawtext=textfile=title.txt:expansion=none:fontcolor=white:fontsize=54:box=1:boxcolor=black@0.55:boxborderw=20:x=(w-text_w)/2:y=h*0.13' : '';
  if (edit.title) await writeFile(join(cwd, 'title.txt'), edit.title);
  for (const [index, asset] of assets.entries()) {
    const duration = durations[index].toFixed(6);
    const source = asset.still ? [] : ['-ss', String(asset.start)];
    const freeze = asset.still ? 'loop=loop=-1:size=1:start=0,settb=1/30,setpts=N,' : '';
    await ffmpeg(cwd, [
      ...source, ...localInput, '-i', asset.file,
      ...(asset.audio ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']),
      '-map', '0:v:0', '-map', asset.audio ? '0:a:0' : '1:a:0',
      '-vf', freeze + crop(1080, 1920, edit) + ',fps=30' + title,
      '-af', 'aresample=48000,apad', '-t', duration,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '4',
      '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-map_metadata', '-1', `segment-${index}.mp4`,
    ]);
  }
  const list = assets.map((_, index) => `file segment-${index}.mp4`).join('\n');
  await writeFile(join(cwd, 'segments.txt'), list);
  await ffmpeg(cwd, ['-f', 'concat', '-safe', '1', '-i', 'segments.txt', '-c', 'copy', '-movflags', '+faststart', join(destination, outputs[0])]);
  const duration = durations.reduce((sum, length) => sum + length, 0);
  const timestamp = Math.min(edit.cover ?? duration / 2, Math.max(0, duration - .1));
  const coverSource = optionalPhoto || assets.find(({ still }) => still)?.file;
  // Read the original frame so the feed crop can use its full width.
  let coverInput = [...localInput, '-i', coverSource];
  if (!coverSource) {
    let remaining = timestamp;
    let index = 0;
    while (index < assets.length - 1 && remaining >= durations[index]) {
      remaining -= durations[index];
      index += 1;
    }
    coverInput = ['-ss', String(assets[index].start + remaining), ...localInput, '-i', assets[index].file];
  }
  for (const [index, height] of [1920, 1350].entries()) {
    await ffmpeg(cwd, [...coverInput, '-map', '0:v:0', '-vf', crop(1080, height, edit),
      '-frames:v', '1', '-q:v', '2', '-update', '1', '-map_metadata', '-1', join(destination, outputs[index + 1])]);
  }
  return { duration: Math.round(duration * 100) / 100, coverFromPhoto: Boolean(coverSource) };
}
