import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(__dirname);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function parseArgs() {
  const args = process.argv.slice(2);
  const out = { timeline: '', audio: '', outPath: '', quality: 'hd', stillOnly: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--timeline') out.timeline = args[++i];
    else if (args[i] === '--audio') out.audio = args[++i];
    else if (args[i] === '--out') out.outPath = args[++i];
    else if (args[i] === '--quality') out.quality = args[++i];
    else if (args[i] === '--still-only') out.stillOnly = true;
  }
  if (!out.timeline || !out.outPath) {
    throw new Error('Usage: node scripts/render_video.js --timeline <json> [--audio <wav>] --out <mp4|dir> [--quality hd|preview] [--still-only]');
  }
  return out;
}

function startStatic(dir) {
  return new Promise((res, rej) => {
    const s = http.createServer((req, r) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
      const full = path.join(dir, rel);
      fs.readFile(full, (e, d) => {
        if (e) { r.writeHead(404); r.end('Not found'); return; }
        r.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
        r.end(d);
      });
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res({ server: s, url: `http://127.0.0.1:${s.address().port}` }));
  });
}

async function main() {
  const { timeline: tlPath, audio, outPath, quality, stillOnly } = parseArgs();
  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  const fps = tl.meta.fps;
  const totalFrames = tl.meta.total_frames;

  const { server, url } = await startStatic(path.join(ROOT, 'src'));
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--font-render-hinting=none'],
  });

  try {
    const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate((d) => window.initTimeline(d), tl);
    await page.waitForFunction(() => window.__READY__ === true);

    if (stillOnly) {
      fs.mkdirSync(outPath, { recursive: true });
      for (const sh of tl.shots) {
        const midF = Math.min(totalFrames - 1, sh.start_frame + Math.floor(sh.frame_count * 0.55));
        await page.evaluate((idx) => window.renderFrame(idx), midF);
        const dst = path.join(outPath, `${sh.id}_${sh.scene}.png`);
        await page.screenshot({ path: dst, type: 'png' });
        console.log(`[still] Saved ${dst}`);
      }
      return;
    }

    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    const scaleFilter = quality === 'preview' ? 'scale=540:960:flags=lanczos' : 'scale=1080:1920:flags=lanczos';
    const crf = quality === 'preview' ? '22' : '16';

    const ffArgs = [
      '-y',
      '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(fps), '-i', '-',
      '-i', audio,
      '-vf', scaleFilter,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p', '-r', String(fps),
      '-c:a', 'aac', '-b:a', '192k', '-shortest',
      '-movflags', '+faststart',
      outPath,
    ];
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((res, rej) => {
      ff.on('error', rej);
      ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`FFmpeg exited ${c}`))));
    });

    for (let f = 0; f < totalFrames; f++) {
      await page.evaluate((idx) => window.renderFrame(idx), f);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (f % 90 === 0 || f === totalFrames - 1) console.log(`[render] Frame ${f + 1}/${totalFrames}`);
    }
    ff.stdin.end();
    await done;
    console.log(`[render] Final MP4 -> ${outPath}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
