import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

const BACKEND_URL = 'http://localhost:8080';
const FRONTEND_URL = 'http://localhost:5173';
const OUTPUT_DIR = path.resolve('audit-evidence/screenshots');

async function getAuthToken() {
  const credentials = {
    fullName: 'Audit Verifier',
    email: 'audit_verifier@scholartwin.edu',
    password: 'Password123!'
  };

  try {
    const regRes = await fetch(`${BACKEND_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    if (regRes.ok) {
      const data = await regRes.json();
      return data.token;
    }
  } catch (e) {
    console.log('Register attempt failed, trying login...');
  }

  const loginRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: credentials.email, password: credentials.password })
  });
  const data = await loginRes.json();
  return data.token;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  console.log('Step 1: Obtaining authentic user token...');
  const token = await getAuthToken();
  console.log('Obtained token:', token ? token.substring(0, 20) + '...' : 'null');

  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const userDataDir = path.resolve('temp-chrome-profile');
  
  console.log('Step 2: Launching headless Chrome...');
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9222',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--disable-gpu',
    '--disable-extensions',
    'http://localhost:5173'
  ]);

  await sleep(2500);

  console.log('Step 3: Connecting to Chrome CDP...');
  const listRes = await fetch('http://localhost:9222/json/list');
  const pages = await listRes.json();
  const page = pages.find(p => p.type === 'page') || pages[0];
  if (!page || !page.webSocketDebuggerUrl) {
    throw new Error('No target page found in Chrome');
  }

  console.log('Connecting to WebSocket:', page.webSocketDebuggerUrl);
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  let msgId = 1;
  const pending = new Map();
  const runtimeErrors = [];

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) {
      pending.get(data.id)(data);
      pending.delete(data.id);
    }
    if (data.method === 'Runtime.exceptionThrown') {
      runtimeErrors.push(data.params.exceptionDetails);
    }
  };

  await new Promise(resolve => ws.onopen = resolve);

  function sendCommand(method, params = {}) {
    return new Promise((resolve) => {
      const id = msgId++;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await sendCommand('Page.enable');
  await sendCommand('Runtime.enable');

  // Inject token
  console.log('Injecting auth token into localStorage...');
  await sendCommand('Runtime.evaluate', {
    expression: `localStorage.setItem('scholartwin_token', '${token}');`
  });

  const routes = [
    { name: '01_dashboard', path: '/dashboard' },
    { name: '02_knowledge_hub', path: '/knowledge-hub' },
    { name: '03_ai_twin_chat', path: '/intelligence?tab=chat' },
    { name: '04_dsa_tracker', path: '/dsa' },
    { name: '05_career_hub', path: '/career' },
    { name: '06_learning_planner', path: '/learning?tab=planner' },
    { name: '07_intelligence', path: '/intelligence' },
    { name: '08_settings_profile', path: '/profile' }
  ];

  const viewports = [
    { name: 'desktop', width: 1920, height: 1080, mobile: false, scale: 1 },
    { name: 'mobile', width: 390, height: 844, mobile: true, scale: 2 }
  ];

  console.log('Step 4: Navigating and capturing screenshots across 8 core surfaces...');

  for (const vp of viewports) {
    console.log(`\nConfiguring viewport: ${vp.name} (${vp.width}x${vp.height})...`);
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: vp.scale,
      mobile: vp.mobile
    });

    for (const route of routes) {
      const targetUrl = `${FRONTEND_URL}${route.path}`;
      console.log(`Capturing [${vp.name}] ${route.name} -> ${targetUrl}`);
      
      await sendCommand('Page.navigate', { url: targetUrl });
      await sleep(1500); // Allow data fetch and animations to settle

      const shot = await sendCommand('Page.captureScreenshot', { format: 'png' });
      if (shot && shot.result && shot.result.data) {
        const filePath = path.join(OUTPUT_DIR, `${route.name}_${vp.name}.png`);
        fs.writeFileSync(filePath, Buffer.from(shot.result.data, 'base64'));
        console.log(`Saved: ${filePath}`);
      } else {
        console.error(`Failed to capture screenshot for ${route.name}`);
      }
    }
  }

  ws.close();
  chromeProc.kill();

  console.log('\nStep 5: Runtime Console & Exception Check...');
  console.log(`Total Runtime Exceptions Detected across all routes: ${runtimeErrors.length}`);
  if (runtimeErrors.length > 0) {
    console.log('Exceptions encountered:');
    runtimeErrors.forEach(e => console.log(JSON.stringify(e)));
  } else {
    console.log('No runtime JavaScript exceptions were thrown on any route!');
  }
}

run().catch(err => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});
