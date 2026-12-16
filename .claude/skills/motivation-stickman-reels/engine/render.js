// Run from a reel folder.
//   node render.js stills 1.5,4.2,9.0   -> stills/s_<t>.jpg
//   node render.js video out.mp4 [f0 f1] -> silent H.264 video of the reel (or frames f0..f1-1)
// Uses Playwright's Chromium (set CHROME=/path/to/chrome to override).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
(async () => {
  const mode = process.argv[2] || 'video';
  const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('pageerror', e => console.log('[page error]', e.message));
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { await Promise.all([...document.fonts].map(f => f.load().catch(() => {}))); await document.fonts.ready; });
  await page.waitForFunction(() => typeof window.renderFrame === 'function');
  const total = await page.evaluate(() => window.TOTAL_FRAMES);
  const frame = (f, q) => page.evaluate(([f, q]) => { renderFrame(f); return grab(q); }, [f, q]);
  if (mode === 'stills') {
    fs.mkdirSync('stills', { recursive: true });
    for (const t of process.argv[3].split(',').map(Number)) {
      const d = await frame(Math.min(total - 1, Math.round(t * 30)), .9);
      fs.writeFileSync(`stills/s_${t.toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    }
  } else {
    const out = process.argv[3] || 'out_silent.mp4';
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const f0 = +(process.argv[4] || 0), f1 = Math.min(total, +(process.argv[5] || total));
    for (let f = f0; f < f1; f++) {
      const d = await frame(f, .95);
      if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
      if (f % 60 === 0) console.log(`frame ${f}/${total}`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await browser.close();
})();
