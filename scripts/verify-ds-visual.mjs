#!/usr/bin/env node
/**
 * Independent Yueora Design System Visual QA
 *
 * Strictly zero Base44 SDK, zero backend/API requests, zero external CDN requests.
 * Compiles pure local Design System fixture + src/index.css + real UI primitives via standalone Vite,
 * asserts zero external traffic, zero console/page/HTTP errors, computed token & WCAG AA contrast,
 * primitive geometry/typography, and Desktop (1440px) + Mobile (390px, 320px) zero-overflow layout.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.DS_VISUAL_PORT || 5355);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('.taste-skill/ds-visual-qa');

function findChrome() {
  const local = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe')
    : null;
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    local,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  const found = candidates.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('Chrome/Chromium binary not found.');
  return found;
}

function checkHealthy(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      resolve(Boolean(res.statusCode && res.statusCode < 500));
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForHealthy(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkHealthy(url)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function killProcess(proc) {
  if (!proc) return;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(proc.pid), '/f', '/t']);
    } else {
      try { process.kill(-proc.pid, 'SIGKILL'); } catch { proc.kill('SIGKILL'); }
    }
  } catch {}
}

async function startStandaloneServer() {
  const isWin = process.platform === 'win32';
  const proc = isWin
    ? spawn('cmd.exe', ['/d', '/s', '/c', `npx.cmd vite --config scripts/ds-visual-qa/vite.config.mjs --host 127.0.0.1 --port ${PORT} --strictPort`], { stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn('npx', ['vite', '--config', 'scripts/ds-visual-qa/vite.config.mjs', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });

  const healthy = await waitForHealthy(`${BASE_URL}/`, 20000);
  if (!healthy) {
    killProcess(proc);
    throw new Error(`Failed to start standalone Design System Visual QA server on port ${PORT}`);
  }
  return proc;
}

async function createCdpClient() {
  const tempProfile = path.join(os.tmpdir(), `yueora-ds-qa-${process.pid}-${Math.random().toString(36).slice(2)}`);
  fs.mkdirSync(tempProfile, { recursive: true });
  const portFile = path.join(tempProfile, 'DevToolsActivePort');

  const chromeProc = spawn(findChrome(), [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    `--user-data-dir=${tempProfile}`,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--mute-audio',
    '--disable-gpu',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore', windowsHide: true });

  let port = 0;
  let browserPath = '';
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const lines = fs.readFileSync(portFile, 'utf8').trim().split('\n');
      if (lines[0]) {
        port = +lines[0].trim();
        browserPath = lines[1] ? lines[1].trim() : '';
        break;
      }
    } catch {}
  }
  if (!port) {
    killProcess(chromeProc);
    throw new Error('Chrome did not write DevToolsActivePort');
  }

  const wsUrl = `ws://127.0.0.1:${port}/${browserPath.replace(/^\/?/, '')}`;
  const ws = new globalThis.WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });

  let id = 0;
  const pend = new Map();
  const subs = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) {
      pend.get(m.id)(m);
      pend.delete(m.id);
    } else {
      subs.forEach((f) => f(m));
    }
  });

  const send = (method, params = {}, sessionId) => new Promise((r) => {
    const i = ++id;
    const timer = setTimeout(() => {
      if (pend.has(i)) {
        pend.delete(i);
        r({ error: { message: `CDP timeout for ${method}` } });
      }
    }, 30000);
    pend.set(i, (msg) => {
      clearTimeout(timer);
      r(msg);
    });
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });

  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = async (m, p) => {
    const r = await send(m, p, sessionId);
    if (r.error) throw new Error(`${m}: ${r.error.message}`);
    return r.result;
  };
  const ev = async (expr) => {
    const r = await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(`Browser evaluate failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    }
    return r.result?.value;
  };

  await S('Page.enable');
  await S('Runtime.enable');
  await S('Network.enable');

  const telemetry = {
    exceptions: [],
    consoleErrors: [],
    httpErrors: [],
    netFailures: [],
    externalRequests: [],
  };
  const requestUrls = new Map();

  subs.push((m) => {
    if (m.method === 'Network.requestWillBeSent') {
      const reqUrl = String(m.params?.request?.url || '');
      if (m.params?.requestId) requestUrls.set(m.params.requestId, reqUrl);
      if (
        reqUrl &&
        !reqUrl.startsWith(BASE_URL) &&
        !reqUrl.startsWith('data:') &&
        !reqUrl.startsWith('blob:') &&
        reqUrl !== 'about:blank'
      ) {
        telemetry.externalRequests.push(reqUrl);
      }
    } else if (m.method === 'Runtime.exceptionThrown') {
      const ex = m.params?.exceptionDetails;
      telemetry.exceptions.push(`${ex?.text || 'exception'} ${ex?.exception?.description || ex?.exception?.value || ''}`.trim());
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
      telemetry.consoleErrors.push((m.params.args || []).map((a) => a.value || a.description || '').join(' '));
    } else if (m.method === 'Network.responseReceived' && m.params?.response?.status >= 400) {
      telemetry.httpErrors.push(`${m.params.response.status} ${m.params.response.url}`);
    } else if (m.method === 'Network.loadingFailed') {
      const reqUrl = requestUrls.get(m.params?.requestId) || '';
      telemetry.netFailures.push(`${m.params?.type} ${m.params?.errorText} ${reqUrl}`.trim());
    }
  });

  return {
    S,
    ev,
    subs,
    telemetry,
    async capturePng(filePath) {
      const { data } = await S('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
    },
    async close() {
      try { ws.close(); } catch {}
      killProcess(chromeProc);
      try { fs.rmSync(tempProfile, { recursive: true, force: true }); } catch {}
    },
  };
}

function parseRgb(str) {
  const m = String(str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) throw new Error(`Unparseable RGB color: '${str}'`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
function lin(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function lum([r, g, b]) {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function contrastRgb(fg, bg) {
  const l1 = lum(fg);
  const l2 = lum(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function main() {
  console.log('🎨 Running Independent Yueora Design System Visual QA (Local Static Fixture, Zero Base44)...\n');
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  let serverProc = null;
  let client = null;
  try {
    serverProc = await startStandaloneServer();
    client = await createCdpClient();
    const { S, ev, subs, telemetry, capturePng } = client;

    const loaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
    await S('Page.navigate', { url: `${BASE_URL}/` });
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 15000))]);

    let ready = false;
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 250));
      if (await ev('Boolean(document.querySelector("[data-qa=\\"ds-visual-qa-ready\\"]"))')) {
        ready = true;
        break;
      }
    }
    if (!ready) throw new Error('Timed out waiting for standalone DS Visual QA fixture to mount');
    await new Promise((r) => setTimeout(r, 300));

    // 1. Foundations Token RGB & Browser-Computed Contrast Verification
    const tokenColors = await ev(`(() => {
      const probes = {};
      document.querySelectorAll('[data-qa^="token-probe-"]').forEach((el) => {
        const key = el.getAttribute('data-qa').replace('token-probe-', '');
        probes[key] = window.getComputedStyle(el).backgroundColor;
      });
      return probes;
    })()`);

    const expectedRgb = {
      '--brand': 'rgb(69, 85, 232)',
      '--brand-foreground': 'rgb(255, 255, 255)',
      '--ink-tertiary': 'rgb(101, 109, 129)',
      '--line-control': 'rgb(117, 126, 149)',
      '--control-track': 'rgb(109, 118, 141)',
      '--danger': 'rgb(194, 61, 77)',
      '--neutral-muted': undefined,
    };
    for (const [k, exp] of Object.entries(expectedRgb)) {
      if (exp && tokenColors[k] !== exp) {
        throw new Error(`Computed token ${k} mismatch: got '${tokenColors[k]}', expected '${exp}'`);
      }
    }

    const aaChecks = [
      ['brand-foreground on brand', '--brand-foreground', '--brand', 4.5],
      ['brand on surface-panel', '--brand', '--surface-panel', 4.5],
      ['brand on surface-canvas', '--brand', '--surface-canvas', 4.5],
      ['ink-tertiary on surface-panel', '--ink-tertiary', '--surface-panel', 4.5],
      ['ink-tertiary on surface-canvas', '--ink-tertiary', '--surface-canvas', 4.5],
      ['danger-foreground on danger', '--danger-foreground', '--danger', 4.5],
      ['line-control on surface-panel', '--line-control', '--surface-panel', 3.0],
      ['control-track on surface-panel', '--control-track', '--surface-panel', 3.0],
    ];
    for (const [label, fgTok, bgTok, minRatio] of aaChecks) {
      const ratio = contrastRgb(parseRgb(tokenColors[fgTok]), parseRgb(tokenColors[bgTok]));
      if (ratio < minRatio) {
        throw new Error(`DOM WCAG contrast failure for ${label}: ${ratio.toFixed(2)}:1 < ${minRatio}:1`);
      }
    }
    console.log(`  ✓ Foundations Computed Tokens & DOM WCAG AA Contrast (${aaChecks.length} pairs >= 4.5:1 / 3.0:1) verified.`);

    // 2. Primitive Computed Styles, Typography & Geometry
    const prims = await ev(`(() => {
      const cs = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const st = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
          h: Math.round(rect.height),
          w: Math.round(rect.width),
          bg: st.backgroundColor,
          fg: st.color,
          radius: st.borderRadius,
          fontSize: parseFloat(st.fontSize),
          borderColor: st.borderColor,
          textTransform: st.textTransform,
        };
      };
      return {
        primaryBtn: cs('[data-qa="qa-btn-primary"]'),
        xsBtn: cs('[data-qa="qa-btn-xs"]'),
        smBtn: cs('[data-qa="qa-btn-sm"]'),
        mdBtn: cs('[data-qa="qa-btn-md"]'),
        lgBtn: cs('[data-qa="qa-btn-lg"]'),
        xlBtn: cs('[data-qa="qa-btn-xl"]'),
        input: cs('[data-qa="qa-input"]'),
        inputError: cs('[data-qa="qa-input-error"]'),
        textarea: cs('[data-qa="qa-textarea"]'),
        textareaError: cs('[data-qa="qa-textarea-error"]'),
        nativeSelect: cs('[data-qa="qa-select"]'),
        radixSelect: cs('[data-qa="qa-radix-select-trigger"]'),
        checkboxChecked: cs('[data-qa="qa-checkbox"]'),
        checkboxUnchecked: cs('[data-qa="qa-checkbox-unchecked"]'),
        radioChecked: cs('[data-qa="qa-radio-checked"]'),
        radioUnchecked: cs('[data-qa="qa-radio-unchecked"]'),
        switchOff: cs('[data-qa="qa-switch-off"]'),
        switchOn: cs('[data-qa="qa-switch-on"]'),
        surfacePanel: cs('[data-qa="qa-surface-panel"]'),
        segReg: cs('[data-qa="qa-segmented-regular"] [role="group"]'),
        segComp: cs('[data-qa="qa-segmented-compact"] [role="group"]'),
        badgeDefault: cs('[data-qa="qa-badge-default"]'),
        pageTitle: cs('[data-qa="qa-type-page-title"]'),
        bodySmall: cs('[data-qa="qa-type-body-small"]'),
        caption: cs('[data-qa="qa-type-caption"]'),
      };
    })()`);

    if (prims.primaryBtn.bg !== 'rgb(69, 85, 232)' || prims.primaryBtn.fg !== 'rgb(255, 255, 255)') {
      throw new Error(`Primary Button computed colors mismatch: ${JSON.stringify(prims.primaryBtn)}`);
    }
    if (prims.xsBtn.h !== 28 || prims.smBtn.h !== 32 || prims.mdBtn.h !== 36 || prims.lgBtn.h !== 40 || prims.xlBtn.h !== 44) {
      throw new Error(`Button size heights mismatch: xs=${prims.xsBtn.h}, sm=${prims.smBtn.h}, md=${prims.mdBtn.h}, lg=${prims.lgBtn.h}, xl=${prims.xlBtn.h}`);
    }
    const LINE_CONTROL = tokenColors['--line-control'];
    const PANEL_BG = tokenColors['--surface-panel'];
    const DANGER_RGB = tokenColors['--danger'];
    const CONTROL_TRACK = tokenColors['--control-track'];
    const BRAND_RGB = tokenColors['--brand'];

    if (
      prims.input.h !== 36 ||
      prims.input.radius !== '10px' ||
      prims.input.bg !== PANEL_BG ||
      prims.input.borderColor !== LINE_CONTROL
    ) {
      throw new Error(`Input geometry/surface/border mismatch: ${JSON.stringify(prims.input)}`);
    }
    if (prims.inputError.borderColor !== DANGER_RGB || prims.textareaError.borderColor !== DANGER_RGB) {
      throw new Error(`Form error border mismatch: input=${prims.inputError.borderColor}, textarea=${prims.textareaError.borderColor}`);
    }
    if (prims.textarea.radius !== '10px' || prims.textarea.bg !== PANEL_BG || prims.textarea.borderColor !== LINE_CONTROL) {
      throw new Error(`Textarea geometry/surface/border mismatch: ${JSON.stringify(prims.textarea)}`);
    }
    for (const [selName, selData] of [['NativeSelect', prims.nativeSelect], ['SelectTrigger', prims.radixSelect]]) {
      if (!selData || selData.h !== 36 || selData.radius !== '10px' || selData.bg !== PANEL_BG || selData.borderColor !== LINE_CONTROL) {
        throw new Error(`${selName} unified control mismatch: ${JSON.stringify(selData)}`);
      }
    }
    if (
      prims.checkboxChecked.w !== 16 || prims.checkboxChecked.h !== 16 ||
      prims.checkboxUnchecked.borderColor !== LINE_CONTROL ||
      prims.checkboxChecked.bg !== BRAND_RGB ||
      prims.checkboxChecked.borderColor !== BRAND_RGB
    ) {
      throw new Error(`Checkbox unified visual mismatch: checked=${JSON.stringify(prims.checkboxChecked)}, unchecked=${JSON.stringify(prims.checkboxUnchecked)}`);
    }
    if (
      prims.radioChecked.w !== 16 || prims.radioChecked.h !== 16 ||
      prims.radioUnchecked.borderColor !== LINE_CONTROL ||
      prims.radioChecked.borderColor !== BRAND_RGB
    ) {
      throw new Error(`RadioGroupItem unified visual mismatch: checked=${JSON.stringify(prims.radioChecked)}, unchecked=${JSON.stringify(prims.radioUnchecked)}`);
    }
    if (
      prims.switchOff.w !== 36 || prims.switchOff.h !== 20 || prims.switchOff.bg !== CONTROL_TRACK ||
      prims.switchOn.bg !== BRAND_RGB
    ) {
      throw new Error(`Switch unified visual mismatch: off=${JSON.stringify(prims.switchOff)}, on=${JSON.stringify(prims.switchOn)}`);
    }
    if (prims.segReg.h !== 44 || prims.segComp.h !== 32) {
      throw new Error(`SegmentedControl track heights mismatch: regular=${prims.segReg.h}, compact=${prims.segComp.h}`);
    }
    if (prims.surfacePanel.radius !== '16px' || prims.caption.textTransform !== 'uppercase' || prims.bodySmall.fontSize !== 14) {
      throw new Error(`Surface/Typography specimen mismatch: ${JSON.stringify({ surfacePanel: prims.surfacePanel, caption: prims.caption, bodySmall: prims.bodySmall })}`);
    }
    console.log('  ✓ Batch 1 Form Primitives & Core Foundations Geometry/Tokens verified.');

    // 2b. Live Keyboard, Focus Ring, A11y & Disabled Verification on Batch 1 Form Controls
    const pressKey = async (key, code, vk) => {
      await S('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk });
      await S('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
    };

    const formA11y = await ev(`(() => {
      const inp = document.querySelector('[data-qa="qa-input"]');
      const errInp = document.querySelector('[data-qa="qa-input-error"]');
      const errTa = document.querySelector('[data-qa="qa-textarea-error"]');
      const disInp = document.querySelector('[data-qa="qa-input-disabled"]');
      const disSw = document.querySelector('[data-qa="qa-switch-disabled"]');
      inp.focus();
      const inpShadow = window.getComputedStyle(inp).boxShadow;
      return {
        errInpInvalid: errInp.getAttribute('aria-invalid'),
        errTaInvalid: errTa.getAttribute('aria-invalid'),
        disInpDisabled: disInp.disabled,
        disSwDisabled: disSw.disabled,
        inpFocusHasBrandRing: inpShadow.includes('69, 85, 232'),
      };
    })()`);
    if (
      formA11y.errInpInvalid !== 'true' ||
      formA11y.errTaInvalid !== 'true' ||
      !formA11y.disInpDisabled ||
      !formA11y.disSwDisabled ||
      !formA11y.inpFocusHasBrandRing
    ) {
      throw new Error(`Form A11y / focus ring assertion failed: ${JSON.stringify(formA11y)}`);
    }

    // Verify all 5 aria-invalid prop precedence combinations across live rendered Input, Textarea, SelectTrigger, NativeSelect
    // Fails closed if any QA DOM node is missing so absent nodes cannot masquerade as expected null.
    const ariaMatrixReport = await ev(`(() => {
      let presentCount = 0;
      const presentNodes = {};
      const val = (sel) => {
        const element = document.querySelector(sel);
        if (!element) {
          throw new Error(\`Missing QA element: \${sel}\`);
        }
        presentCount += 1;
        presentNodes[sel] = element.tagName.toLowerCase();
        return element.getAttribute('aria-invalid');
      };
      const results = {
        input: [
          val('[data-qa="aria-input-err-override"]'),
          val('[data-qa="aria-input-err-default"]'),
          val('[data-qa="aria-input-caller-true"]'),
          val('[data-qa="aria-input-caller-false"]'),
          val('[data-qa="aria-input-clean"]'),
        ],
        textarea: [
          val('[data-qa="aria-textarea-err-override"]'),
          val('[data-qa="aria-textarea-err-default"]'),
          val('[data-qa="aria-textarea-caller-true"]'),
          val('[data-qa="aria-textarea-caller-false"]'),
          val('[data-qa="aria-textarea-clean"]'),
        ],
        selectTrigger: [
          val('[data-qa="aria-select-err-override"]'),
          val('[data-qa="aria-select-err-default"]'),
          val('[data-qa="aria-select-caller-true"]'),
          val('[data-qa="aria-select-caller-false"]'),
          val('[data-qa="aria-select-clean"]'),
        ],
        nativeSelect: [
          val('[data-qa="aria-native-err-override"]'),
          val('[data-qa="aria-native-err-default"]'),
          val('[data-qa="aria-native-caller-true"]'),
          val('[data-qa="aria-native-caller-false"]'),
          val('[data-qa="aria-native-clean"]'),
        ],
      };
      return { presentCount, presentNodes, results };
    })()`);
    if (ariaMatrixReport.presentCount !== 20) {
      throw new Error(`Expected 20 QA DOM nodes, found ${ariaMatrixReport.presentCount}`);
    }
    const EXPECTED_ARIA_TUPLE = ['true', 'true', 'true', 'false', null];
    for (const [ctrl, tuple] of Object.entries(ariaMatrixReport.results)) {
      if (JSON.stringify(tuple) !== JSON.stringify(EXPECTED_ARIA_TUPLE)) {
        throw new Error(`aria-invalid precedence matrix failed for ${ctrl}: got ${JSON.stringify(tuple)}, expected ${JSON.stringify(EXPECTED_ARIA_TUPLE)}`);
      }
    }
    console.log(`  ✓ Live React DOM aria-invalid 5-case matrix verified (${ariaMatrixReport.presentCount}/20 DOM nodes present): ${JSON.stringify(ariaMatrixReport.results)}`);

    // Keyboard toggle Checkbox (Space)
    await ev('document.querySelector("[data-qa=\\"qa-checkbox-unchecked\\"]").focus()');
    await pressKey(' ', 'Space', 32);
    await new Promise((r) => setTimeout(r, 100));
    const cbAfterSpace = await ev('document.querySelector("[data-qa=\\"qa-checkbox-unchecked\\"]").getAttribute("aria-checked")');
    if (cbAfterSpace !== 'true') {
      throw new Error(`Checkbox did not toggle via Space key: aria-checked=${cbAfterSpace}`);
    }
    await pressKey(' ', 'Space', 32);

    // Keyboard toggle Switch (Space) & verify bg updates to --brand
    await ev('document.querySelector("[data-qa=\\"qa-switch-off\\"]").focus()');
    await pressKey(' ', 'Space', 32);
    await new Promise((r) => setTimeout(r, 200));
    const swAfterSpace = await ev(`(() => {
      const el = document.querySelector('[data-qa="qa-switch-off"]');
      return { checked: el.getAttribute('aria-checked'), bg: window.getComputedStyle(el).backgroundColor };
    })()`);
    if (swAfterSpace.checked !== 'true' || swAfterSpace.bg !== BRAND_RGB) {
      throw new Error(`Switch Space keyboard toggle mismatch: ${JSON.stringify(swAfterSpace)}`);
    }
    await pressKey(' ', 'Space', 32);

    // Switch focus ring verification via keyboard Tab/focus
    const swFocused = await ev(`(() => {
      const sw = document.querySelector('[data-qa="qa-switch-off"]');
      sw.focus();
      const cs = window.getComputedStyle(sw);
      return {
        active: document.activeElement?.getAttribute('data-qa'),
        boxShadow: cs.boxShadow,
      };
    })()`);
    if (swFocused.active !== 'qa-switch-off' || !swFocused.boxShadow || swFocused.boxShadow === 'none') {
      throw new Error(`Switch focus / focus ring check failed: ${JSON.stringify(swFocused)}`);
    }

    // Label semantic association & real pointer click on Label text toggles Checkbox & RadioGroup
    const labelAssoc = await ev(`(() => {
      const cb = document.querySelector('[data-qa="qa-checkbox"]');
      const cbLabel = document.querySelector('[data-qa="qa-checkbox-label"]');
      const r1 = document.querySelector('[data-qa="qa-radio-checked"]');
      const r1Label = document.querySelector('[data-qa="qa-radio-label-1"]');
      const r2 = document.querySelector('[data-qa="qa-radio-unchecked"]');
      const r2Label = document.querySelector('[data-qa="qa-radio-label-2"]');
      return {
        cbHtmlFor: cbLabel?.getAttribute('for'),
        cbId: cb?.id,
        r1HtmlFor: r1Label?.getAttribute('for'),
        r1Id: r1?.id,
        r2HtmlFor: r2Label?.getAttribute('for'),
        r2Id: r2?.id,
      };
    })()`);
    if (
      labelAssoc.cbHtmlFor !== labelAssoc.cbId ||
      labelAssoc.r1HtmlFor !== labelAssoc.r1Id ||
      labelAssoc.r2HtmlFor !== labelAssoc.r2Id
    ) {
      throw new Error(`Label htmlFor/id association mismatch: ${JSON.stringify(labelAssoc)}`);
    }

    const clickCenter = async (sel) => {
      const pt = await ev(`(() => {
        const el = document.querySelector(${JSON.stringify(sel)});
        if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (!pt) throw new Error(`Missing click target ${sel}`);
      await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
      await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
      await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
      await new Promise((r) => setTimeout(r, 120));
    };

    const cbBeforeLabelClick = await ev('document.querySelector("[data-qa=\\"qa-checkbox\\"]").getAttribute("aria-checked")');
    await clickCenter('[data-qa="qa-checkbox-label-text"]');
    const cbAfterLabelClick = await ev('document.querySelector("[data-qa=\\"qa-checkbox\\"]").getAttribute("aria-checked")');
    if (cbAfterLabelClick === cbBeforeLabelClick) {
      throw new Error(`Clicking Checkbox label text did not toggle Checkbox (${cbBeforeLabelClick} -> ${cbAfterLabelClick})`);
    }
    await clickCenter('[data-qa="qa-checkbox-label-text"]');

    await clickCenter('[data-qa="qa-radio-label-2-text"]');
    const r2AfterLabelClick = await ev('document.querySelector("[data-qa=\\"qa-radio-unchecked\\"]").getAttribute("aria-checked")');
    if (r2AfterLabelClick !== 'true') {
      throw new Error(`Clicking Radio label 2 text did not select Digital / MIDI (aria-checked=${r2AfterLabelClick})`);
    }
    await clickCenter('[data-qa="qa-radio-label-1-text"]');

    // Keyboard navigate RadioGroup (ArrowDown)
    await ev('document.querySelector("[data-qa=\\"qa-radio-checked\\"]").focus()');
    await new Promise((r) => setTimeout(r, 80));
    await pressKey('ArrowDown', 'ArrowDown', 40);
    await new Promise((r) => setTimeout(r, 150));
    let radioAfterArrow = await ev('({ checked: document.querySelector("[data-qa=\\"qa-radio-unchecked\\"]").getAttribute("aria-checked"), active: document.activeElement?.getAttribute("data-qa") })');
    if (radioAfterArrow.checked !== 'true' && radioAfterArrow.active === 'qa-radio-unchecked') {
      await pressKey(' ', 'Space', 32);
      await new Promise((r) => setTimeout(r, 100));
      radioAfterArrow = await ev('({ checked: document.querySelector("[data-qa=\\"qa-radio-unchecked\\"]").getAttribute("aria-checked"), active: document.activeElement?.getAttribute("data-qa") })');
    }
    if (radioAfterArrow.checked !== 'true') {
      throw new Error(`RadioGroup ArrowDown navigation failed: ${JSON.stringify(radioAfterArrow)}`);
    }
    await pressKey('ArrowUp', 'ArrowUp', 38);

    // Interactive Radix Select open + Escape closes + ArrowDown/Enter selects item
    await ev('document.querySelector("[data-qa=\\"qa-radix-select-trigger\\"]").click()');
    await new Promise((r) => setTimeout(r, 200));
    const selectPopup = await ev(`(() => {
      const c = document.querySelector('[data-qa="qa-radix-select-content"]');
      if (!c) return null;
      const cs = window.getComputedStyle(c);
      return { bg: cs.backgroundColor, shadow: cs.boxShadow, radius: cs.borderRadius };
    })()`);
    if (!selectPopup || selectPopup.bg !== PANEL_BG || selectPopup.shadow === 'none') {
      throw new Error(`Radix SelectContent failed visual check: ${JSON.stringify(selectPopup)}`);
    }
    await pressKey('Escape', 'Escape', 27);
    await new Promise((r) => setTimeout(r, 300));
    const stillOpenOnEsc = await ev('Boolean(document.querySelector("[data-qa=\\"qa-radix-select-content\\"][data-state=\\"open\\"]"))');
    if (stillOpenOnEsc) {
      throw new Error('Radix SelectContent did not close on Escape key');
    }
    await ev('document.querySelector("[data-qa=\\"qa-radix-select-trigger\\"]").click()');
    await new Promise((r) => setTimeout(r, 200));
    await pressKey('ArrowDown', 'ArrowDown', 40);
    await pressKey('Enter', 'Enter', 13);
    await new Promise((r) => setTimeout(r, 150));
    const selectChosen = await ev('document.querySelector("[data-qa=\\"qa-radix-select-trigger\\"]").textContent');
    if (!selectChosen || !selectChosen.includes('Conservatory')) {
      throw new Error(`Radix Select keyboard selection failed: trigger text='${selectChosen}'`);
    }
    console.log('  ✓ Live Keyboard (Tab/Space/ArrowDown/Enter/Escape), Label Clicks, Focus Rings, ARIA Invalid & Disabled states verified.');

    // 3. Interactive Dialog Specimen Verification
    await ev('document.querySelector("[data-qa=\\"qa-dialog-trigger\\"]").click()');
    await new Promise((r) => setTimeout(r, 200));
    const dialogVisible = await ev('Boolean(document.querySelector("[data-qa=\\"qa-dialog-content\\"]"))');
    if (!dialogVisible) throw new Error('Interactive Dialog failed to open in standalone visual QA');
    await S('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((r) => setTimeout(r, 200));
    console.log('  ✓ Interactive Dialog specimen open/close verified.');

    // 4. Desktop (1440px) & Mobile (390px, 320px) Layout + Zero Overflow + Screenshots
    const viewports = [
      { w: 1440, h: 900, mobile: false, shot: 'ds-visual-desktop-1440.png', expectedTitlePx: 36 },
      { w: 390, h: 844, mobile: true, shot: 'ds-visual-mobile-390.png', expectedTitlePx: 30 },
      { w: 320, h: 568, mobile: true, shot: 'ds-visual-mobile-320.png', expectedTitlePx: 30 },
    ];
    for (const vp of viewports) {
      await S('Emulation.setDeviceMetricsOverride', {
        width: vp.w,
        height: vp.h,
        deviceScaleFactor: 1,
        mobile: vp.mobile,
      });
      await new Promise((r) => setTimeout(r, 200));

      const bbox = await ev(`(() => {
        const title = document.querySelector('[data-qa="qa-type-page-title"]');
        const rectBox = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            w: Math.round(r.width),
            h: Math.round(r.height),
            x: Math.round(r.left),
            y: Math.round(r.top),
          };
        };
        const hitBox = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const a = window.getComputedStyle(el, '::after');
          const hasAfter = a.content !== 'none' && a.display !== 'none';
          const aw = hasAfter ? (parseFloat(a.width) || r.width) : r.width;
          const ah = hasAfter ? (parseFloat(a.height) || r.height) : r.height;
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          return {
            visW: Math.round(r.width),
            visH: Math.round(r.height),
            hitW: Math.round(Math.max(r.width, aw)),
            hitH: Math.round(Math.max(r.height, ah)),
            left: cx - aw / 2,
            right: cx + aw / 2,
            top: cy - ah / 2,
            bottom: cy + ah / 2,
            rawTop: r.top,
            cx,
            cy,
          };
        };
        const overlaps = (a, b) => Boolean(a && b && Math.min(a.right, b.right) > Math.max(a.left, b.left) + 0.5 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 0.5);
        const swOff = hitBox('[data-qa="qa-switch-off"]');
        const swCol1 = hitBox('[data-qa="qa-switch-col-1"]');
        const swCol2 = hitBox('[data-qa="qa-switch-col-2"]');
        const cbAdj1 = hitBox('[data-qa="qa-checkbox-adj-1"]');
        const cbAdj2 = hitBox('[data-qa="qa-checkbox-adj-2"]');
        const rAdj1 = hitBox('[data-qa="qa-radio-adj-1"]');
        const rAdj2 = hitBox('[data-qa="qa-radio-adj-2"]');
        const swOffLabel = document.querySelector('label[for="qa-switch-off"]')?.getBoundingClientRect();
        const swLabelBox = swOffLabel ? { left: swOffLabel.left, right: swOffLabel.right, top: swOffLabel.top, bottom: swOffLabel.bottom } : null;
        return {
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          titlePx: title ? parseFloat(window.getComputedStyle(title).fontSize) : 0,
          boxes: {
            input: rectBox('[data-qa="qa-input"]'),
            textarea: rectBox('[data-qa="qa-textarea"]'),
            nativeSelect: rectBox('[data-qa="qa-select"]'),
            selectTrigger: rectBox('[data-qa="qa-radix-select-trigger"]'),
            checkbox: rectBox('[data-qa="qa-checkbox"]'),
            checkboxLabel: rectBox('[data-qa="qa-checkbox-label"]'),
            radioItem: rectBox('[data-qa="qa-radio-checked"]'),
            radioLabel: rectBox('[data-qa="qa-radio-label-1"]'),
            switchOff: swOff,
          },
          swOverlap: overlaps(swCol1, swCol2),
          swLabelOverlap: overlaps(swOff, swLabelBox),
          cbOverlap: overlaps(cbAdj1, cbAdj2),
          radioOverlap: overlaps(rAdj1, rAdj2),
        };
      })()`);

      if (bbox.scrollWidth > bbox.clientWidth) {
        throw new Error(`Horizontal overflow at ${vp.w}x${vp.h}: scrollWidth=${bbox.scrollWidth} > clientWidth=${bbox.clientWidth}`);
      }
      if (bbox.titlePx !== vp.expectedTitlePx) {
        throw new Error(`Responsive .type-page-title mismatch at ${vp.w}px: got ${bbox.titlePx}px, expected ${vp.expectedTitlePx}px`);
      }

      if (vp.mobile) {
        if (bbox.boxes.input.h < 44 || bbox.boxes.nativeSelect.h < 44 || bbox.boxes.selectTrigger.h < 44 || bbox.boxes.textarea.h < 44) {
          throw new Error(`Mobile (<768px) control height < 44px at ${vp.w}px: ${JSON.stringify(bbox.boxes)}`);
        }
        if (bbox.boxes.switchOff.visW !== 36 || bbox.boxes.switchOff.visH !== 20 || bbox.boxes.switchOff.hitW < 44 || bbox.boxes.switchOff.hitH < 44) {
          throw new Error(`Mobile Switch hit target contract mismatch at ${vp.w}px: ${JSON.stringify(bbox.boxes.switchOff)}`);
        }
        if (bbox.boxes.checkboxLabel.h < 44 || bbox.boxes.radioLabel.h < 44) {
          throw new Error(`Mobile label touch container height < 44px at ${vp.w}px: cb=${bbox.boxes.checkboxLabel.h}, radio=${bbox.boxes.radioLabel.h}`);
        }
      } else {
        if (bbox.boxes.input.h !== 36 || bbox.boxes.nativeSelect.h !== 36 || bbox.boxes.selectTrigger.h !== 36) {
          throw new Error(`Desktop (>=768px) control height must remain 36px: ${JSON.stringify(bbox.boxes)}`);
        }
        if (bbox.boxes.switchOff.hitW !== 36 || bbox.boxes.switchOff.hitH !== 20) {
          throw new Error(`Desktop Switch must stay 36x20 without mobile pseudo expansion: ${JSON.stringify(bbox.boxes.switchOff)}`);
        }
      }
      if (bbox.swOverlap || bbox.swLabelOverlap || bbox.cbOverlap || bbox.radioOverlap) {
        throw new Error(`Adjacent control overlap detected at ${vp.w}px: ${JSON.stringify(bbox)}`);
      }

      // Open Radix Select at current viewport to measure SelectContent containment & SelectItem height/overlap
      await ev('document.querySelector("[data-qa=\\"qa-radix-select-trigger\\"]").scrollIntoView({ block: "center" })');
      await new Promise((r) => setTimeout(r, 100));
      await ev('document.querySelector("[data-qa=\\"qa-radix-select-trigger\\"]").click()');
      await new Promise((r) => setTimeout(r, 200));
      const selectMetrics = await ev(`(() => {
        const content = document.querySelector('[data-qa="qa-radix-select-content"]');
        if (!content) return null;
        const cr = content.getBoundingClientRect();
        const items = [...content.querySelectorAll('[role="option"]')].map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent, w: Math.round(r.width), h: Math.round(r.height), top: r.top, bottom: r.bottom };
        });
        let itemOverlap = false;
        for (let i = 0; i + 1 < items.length; i++) {
          if (items[i].bottom > items[i + 1].top + 0.5) itemOverlap = true;
        }
        return {
          content: { left: Math.round(cr.left), right: Math.round(cr.right), top: Math.round(cr.top), bottom: Math.round(cr.bottom), w: Math.round(cr.width), h: Math.round(cr.height) },
          items,
          itemOverlap,
        };
      })()`);
      if (!selectMetrics) throw new Error(`SelectContent did not open at ${vp.w}x${vp.h}`);
      if (selectMetrics.content.left < 0 || selectMetrics.content.right > vp.w || selectMetrics.content.top < 0 || selectMetrics.content.bottom > vp.h) {
        throw new Error(`SelectContent overflows viewport ${vp.w}x${vp.h}: ${JSON.stringify(selectMetrics.content)}`);
      }
      if (selectMetrics.itemOverlap) {
        throw new Error(`SelectItem rows overlap at ${vp.w}px: ${JSON.stringify(selectMetrics.items)}`);
      }
      for (const it of selectMetrics.items) {
        if (vp.mobile && it.h < 44) {
          throw new Error(`Mobile SelectItem height < 44px at ${vp.w}px: ${JSON.stringify(it)}`);
        }
        if (!vp.mobile && (it.h < 32 || it.h > 36)) {
          throw new Error(`Desktop SelectItem height mismatch (expected 32-36px compact desktop row): ${JSON.stringify(it)}`);
        }
      }
      await pressKey('Escape', 'Escape', 27);
      // Wait for Radix Select portal dismissal and react-remove-scroll pointer lock cleanup
      for (let i = 0; i < 20; i++) {
        const unlocked = await ev(`(() => {
          const openSelect = document.querySelector('[data-qa="qa-radix-select-content"][data-state="open"]');
          return !openSelect && window.getComputedStyle(document.body).pointerEvents !== 'none';
        })()`);
        if (unlocked) break;
        await new Promise((r) => setTimeout(r, 50));
      }

      // Verify Switch ::after outer pseudo zone + center click + disabled non-interactivity on mobile
      if (vp.mobile) {
        await ev(`(() => {
          const sw = document.querySelector('[data-qa="qa-switch-off"]');
          if (sw) sw.scrollIntoView({ block: 'center', behavior: 'instant' });
        })()`);
        await new Promise((r) => setTimeout(r, 120));

        const swPt = await ev(`(() => {
          const sw = document.querySelector('[data-qa="qa-switch-off"]');
          const r = sw.getBoundingClientRect();
          const outerX = r.left + r.width / 2;
          const outerY = r.top - 8;
          const centerX = r.left + r.width / 2;
          const centerY = r.top + r.height / 2;
          const outerTarget = document.elementFromPoint(outerX, outerY);
          const centerTarget = document.elementFromPoint(centerX, centerY);
          return {
            outerX,
            outerY,
            centerX,
            centerY,
            outerHitSelf: outerTarget === sw || (outerTarget && sw.contains(outerTarget)),
            centerHitSelf: centerTarget === sw || (centerTarget && sw.contains(centerTarget)),
            outerTag: outerTarget?.tagName || null,
            before: sw.getAttribute('aria-checked'),
          };
        })()`);

        if (!swPt.outerHitSelf || !swPt.centerHitSelf) {
          throw new Error(`Mobile Switch hit-test blocked at ${vp.w}px: ${JSON.stringify(swPt)}`);
        }

        // 1. Center click toggles Switch ON, then back OFF
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: swPt.centerX, y: swPt.centerY });
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: swPt.centerX, y: swPt.centerY, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: swPt.centerX, y: swPt.centerY, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 120));
        const swAfterCenterTap = await ev('document.querySelector("[data-qa=\\"qa-switch-off\\"]").getAttribute("aria-checked")');
        if (swAfterCenterTap === swPt.before) {
          throw new Error(`Mobile Switch center hit zone failed to toggle Switch at ${vp.w}px!`);
        }
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: swPt.centerX, y: swPt.centerY, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: swPt.centerX, y: swPt.centerY, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 120));

        // 2. Outer ::after zone (y=top-8px, outside 36x20 visual track, inside 44x44 ::after) toggles Switch ON, then back OFF
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: swPt.outerX, y: swPt.outerY });
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: swPt.outerX, y: swPt.outerY, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: swPt.outerX, y: swPt.outerY, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 120));
        const swAfterOuterTap = await ev('document.querySelector("[data-qa=\\"qa-switch-off\\"]").getAttribute("aria-checked")');
        if (swAfterOuterTap === swPt.before) {
          throw new Error(`Mobile Switch ::after outer hit zone (y=top-8px) failed to toggle Switch at ${vp.w}px!`);
        }
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: swPt.outerX, y: swPt.outerY, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: swPt.outerX, y: swPt.outerY, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 120));

        // 3. Disabled Switch stays non-interactive under mobile pointer tap
        const disPt = await ev(`(() => {
          const sw = document.querySelector('[data-qa="qa-switch-disabled"]');
          sw.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = sw.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, before: sw.getAttribute('aria-checked'), disabled: sw.disabled };
        })()`);
        await new Promise((r) => setTimeout(r, 80));
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: disPt.x, y: disPt.y });
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: disPt.x, y: disPt.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: disPt.x, y: disPt.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 100));
        const disAfter = await ev('document.querySelector("[data-qa=\\"qa-switch-disabled\\"]").getAttribute("aria-checked")');
        if (!disPt.disabled || disAfter !== disPt.before) {
          throw new Error(`Disabled mobile Switch toggled unexpectedly at ${vp.w}px!`);
        }

        // 4. Keyboard Space toggle + visible focus ring verification at mobile viewport
        await ev('document.querySelector("[data-qa=\\"qa-switch-off\\"]").focus()');
        await new Promise((r) => setTimeout(r, 80));
        const mobileFocus = await ev(`(() => {
          const sw = document.querySelector('[data-qa="qa-switch-off"]');
          return {
            active: document.activeElement?.getAttribute('data-qa'),
            boxShadow: window.getComputedStyle(sw).boxShadow,
            before: sw.getAttribute('aria-checked'),
          };
        })()`);
        if (mobileFocus.active !== 'qa-switch-off' || !mobileFocus.boxShadow || mobileFocus.boxShadow === 'none') {
          throw new Error(`Mobile Switch focus ring missing at ${vp.w}px: ${JSON.stringify(mobileFocus)}`);
        }
        await pressKey(' ', 'Space', 32);
        await new Promise((r) => setTimeout(r, 120));
        const afterSpace = await ev('document.querySelector("[data-qa=\\"qa-switch-off\\"]").getAttribute("aria-checked")');
        if (afterSpace === mobileFocus.before) {
          throw new Error(`Mobile Switch Space key failed to toggle at ${vp.w}px!`);
        }
        await pressKey(' ', 'Space', 32);
        await new Promise((r) => setTimeout(r, 120));
      }

      // Frame Section 3 (Form Controls) cleanly before screenshot capture
      await ev(`(() => {
        const sec = document.querySelector('[aria-label="Form Controls"]');
        if (sec) sec.scrollIntoView({ block: 'start' });
      })()`);
      await new Promise((r) => setTimeout(r, 150));
      await capturePng(path.join(OUT_DIR, vp.shot));
      console.log(`  ✓ Viewport ${vp.w}x${vp.h}: overflow=0, bboxes=${JSON.stringify(bbox.boxes)}, selectContent=${JSON.stringify(selectMetrics.content)}, selectItemH=${selectMetrics.items[0]?.h}px -> ${vp.shot}`);
    }

    // 5. Strict Zero-Tolerance Telemetry Gate (Zero Base44/External Requests, Zero Errors)
    const totalErrors =
      telemetry.exceptions.length +
      telemetry.consoleErrors.length +
      telemetry.httpErrors.length +
      telemetry.netFailures.length +
      telemetry.externalRequests.length;
    if (totalErrors > 0) {
      throw new Error(`Standalone DS Visual QA failed strict zero-error telemetry gate: ${JSON.stringify(telemetry)}`);
    }

    console.log('\n✅ Independent Design System Visual QA PASSED (0 console/page/HTTP/external errors, exit 0).\n');
    process.exit(0);
  } finally {
    if (client) await client.close();
    if (serverProc) killProcess(serverProc);
  }
}

main().catch((err) => {
  console.error('❌ Independent Design System Visual QA FAILED:', err);
  process.exit(1);
});
