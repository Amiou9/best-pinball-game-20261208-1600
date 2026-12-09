// tools/test.mjs — Verifikasi headless NUSANTARA PINBALL (CDP, Node stdlib +
// WebSocket global): load tanpa console error / request gagal / request
// non-localhost, mainkan game (launch, flipper, bumper, ramp, drain,
// game over + restart), lalu 4 screenshot JPEG 1280x800 ke screenshots/.
// Pakai: node tools/test.mjs  (serve.ts harus jalan di :8080, chrome headless
// shell jalan dengan --remote-debugging-port=9222)
import { writeFileSync, statSync, readFileSync } from 'node:fs';

const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const BASE = 'http://localhost:8080';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
}

async function getJson(url) {
  const res = await fetch(url);
  return res.json();
}

class CDP {
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 0; this.pending = new Map(); this.events = []; }
  async open() {
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { this.pending.get(d.id)(d); this.pending.delete(d.id); }
      else if (d.method) this.events.push(d);
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res) => {
      this.pending.set(id, res);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result?.result?.value;
  }
  async shot(path) {
    const r = await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(path, Buffer.from(r.result.data, 'base64'));
    const kb = Math.round(statSync(path).size / 1024);
    console.log(`shot ${path} (${kb} KiB)`);
    return kb;
  }
}

async function main() {
  const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
  // Start the headless shell (already running is fine — reuse it).
  const { spawn } = await import('node:child_process');
  let shell = null;
  try {
    await getJson('http://localhost:9222/json/version');
  } catch {
    shell = spawn(SHELL, ['--headless', '--no-sandbox', '--remote-debugging-port=9222', '--window-size=1280,800', 'about:blank'], { stdio: 'ignore' });
    await sleep(2500);
  }
  const targets = await getJson('http://localhost:9222/json/list');
  const page = targets.find((t) => t.type === 'page');
  const cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  const errors = [];
  const origEval = cdp.eval.bind(cdp);
  cdp.eval = async (expr) => origEval(expr);

  // ---- 1. Load the title screen, watch for console errors and bad requests.
  await cdp.send('Page.navigate', { url: `${BASE}/index.html?shot=start&seed=1` });
  await sleep(2500);
  const loaded = await cdp.eval(`!!window.__pinball && !!document.querySelector('#game')`);
  check('game loads (window.__pinball present)', loaded === true);
  const consoleErrors = cdp.events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
  check('no console errors on load', consoleErrors.length === 0, consoleErrors.slice(0, 2).map((e) => JSON.stringify(e.params).slice(0, 200)).join(' | '));
  const badReq = cdp.events.filter((e) => e.method === 'Network.loadingFailed' || (e.method === 'Network.responseReceived' && e.params.response.status >= 400));
  check('no failed requests', badReq.length === 0);
  const extReq = cdp.events.filter((e) => e.method === 'Network.requestWillBeSent' && !e.params.request.url.startsWith('http://localhost:8080') && !e.params.request.url.startsWith('data:') && !e.params.request.url.startsWith('chrome'));
  check('no network requests outside localhost', extReq.length === 0, extReq.slice(0, 2).map((e) => e.params.request.url).join(', '));

  // ---- 2. Start a game and launch the ball.
  await cdp.eval(`window.__pinballTest.start()`);
  await sleep(300);
  let state = await cdp.eval(`window.__pinball.state`);
  check('start -> serve state', state === 'serve', `state=${state}`);
  await cdp.eval(`window.__pinballTest.launch(80)`);
  await sleep(500);
  state = await cdp.eval(`window.__pinball.state`);
  check('launch -> play state', state === 'play', `state=${state}`);
  const ball0 = await cdp.eval(`window.__pinballTest.balls()[0]`);
  check('ball is moving after launch', ball0 && Math.hypot(ball0.vx, ball0.vy) > 50, JSON.stringify(ball0));

  // ---- 3. Flippers respond.
  const angleBefore = await cdp.eval(`window.__pinball.flippers.left.angle`);
  await cdp.eval(`window.__pinballTest.pressFlipper('left', 150)`);
  await sleep(120);
  const angleDuring = await cdp.eval(`window.__pinball.flippers.left.angle`);
  check('left flipper snaps up on input', angleDuring < angleBefore - 0.2, `before=${angleBefore?.toFixed(2)} during=${angleDuring?.toFixed(2)}`);

  // ---- 4. Let the ball play; score should rise from bumper/rollover hits.
  const score0 = await cdp.eval(`window.__pinball.score`);
  // Nudge the ball into the bumper field a few times.
  for (let i = 0; i < 6; i++) {
    await cdp.eval(`window.__pinballTest.setBall(300, 380, ${(Math.random() - 0.5) * 400}, -350)`);
    await sleep(700);
  }
  const score1 = await cdp.eval(`window.__pinball.score`);
  check('score increases while playing', score1 > score0, `score ${score0} -> ${score1}`);

  // ---- 5. Bumper hit awards points directly.
  const sBefore = await cdp.eval(`window.__pinball.score`);
  await cdp.eval(`window.__pinballTest.setBall(220, 360, 0, -200)`);
  await sleep(400);
  const sAfter = await cdp.eval(`window.__pinball.score`);
  check('bumper hit scores', sAfter > sBefore, `score ${sBefore} -> ${sAfter}`);

  // ---- 6. Ramp ride awards points.
  const rBefore = await cdp.eval(`window.__pinball.score`);
  await cdp.eval(`window.__pinballTest.setBall(118, 320, 0, -400)`);
  await sleep(1600);
  const rAfter = await cdp.eval(`window.__pinball.score`);
  check('ramp ride scores', rAfter > rBefore, `score ${rBefore} -> ${rAfter}`);

  // ---- 7. Drain loses the ball and serves the next one (ball save off,
  // or the drain would be rescued instead of costing a ball).
  const ballsLeftBefore = await cdp.eval(`window.__pinball.ballsLeft`);
  await cdp.eval(`window.__pinball.ballSave = 0; window.__pinballTest.setBall(300, 740, 0, 300)`);
  await sleep(600);
  const ballsLeftAfter = await cdp.eval(`window.__pinball.ballsLeft`);
  const stateAfterDrain = await cdp.eval(`window.__pinball.state`);
  check('drain loses a ball and re-serves', ballsLeftAfter === ballsLeftBefore - 1 && stateAfterDrain === 'serve', `balls ${ballsLeftBefore} -> ${ballsLeftAfter}, state=${stateAfterDrain}`);

  // ---- 8. Game over + restart.
  await cdp.eval(`window.__pinball.ballsLeft = 1; window.__pinball.ballSave = 0; window.__pinballTest.setBall(300, 740, 0, 300)`);
  await sleep(600);
  const over = await cdp.eval(`window.__pinball.state`);
  check('last ball drained -> game over', over === 'gameover', `state=${over}`);
  await cdp.eval(`window.__pinballTest.start()`);
  await sleep(300);
  const restarted = await cdp.eval(`window.__pinball.state`);
  check('restart serves a new ball', restarted === 'serve', `state=${restarted}`);

  // ---- 9. Screenshots (real renders, one per shot in shots.json).
  // Clear the saved high score first so the title shot starts at 0.
  for (const shot of shots) {
    await cdp.eval(`localStorage.clear()`);
    await cdp.send('Page.navigate', { url: `${BASE}/index.html${shot.query}` });
    await sleep(2200);
    const kb = await cdp.shot(new URL(`../screenshots/${shot.name}`, import.meta.url).pathname);
    check(`screenshot ${shot.name} under 256 KiB`, kb < 256, `${kb} KiB`);
  }
  // The cover must show the play scene: re-check it loads as a real render.
  const coverBytes = statSync(new URL('../screenshots/1-cover.jpg', import.meta.url).pathname).size;
  check('cover screenshot is a real JPEG', coverBytes > 20000, `${Math.round(coverBytes / 1024)} KiB`);

  if (shell) shell.kill();
  console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error('TEST CRASH:', e.message); process.exit(2); });
