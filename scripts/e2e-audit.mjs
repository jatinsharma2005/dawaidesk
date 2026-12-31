/**
 * Live end-to-end integration & responsive layout verification script.
 *
 * Spawns an isolated local mongod, seeds Aarogya Medical Store, starts the
 * built Express API and Next.js production server, runs full integration checks
 * (admin -> public reflection) and responsive viewport overflow checks across
 * 320px..1920px if Chromium/Edge is installed.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MONGOD_CANDIDATES = [
  process.env.MONGOD_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\6.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\5.0\\bin\\mongod.exe',
  '/usr/bin/mongod',
].filter(Boolean);

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });
}

async function waitPort(port, timeoutMs = 20_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const ok = await new Promise((r) => {
      const c = net.connect({ host: '127.0.0.1', port }, () => {
        c.destroy();
        r(true);
      });
      c.on('error', () => r(false));
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timeout waiting for port ${port}`);
}

async function runCmd(cmd, args, cwd, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...extraEnv }, stdio: 'pipe', shell: true });
    let out = '';
    p.stdout.on('data', (d) => (out += d.toString()));
    p.stderr.on('data', (d) => (out += d.toString()));
    p.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${args.join(' ')} failed (${code}):\n${out}`))));
  });
}

async function main() {
  const mongodBin = MONGOD_CANDIDATES.find((p) => existsSync(p));
  if (!mongodBin) throw new Error('mongod binary not found');

  const dbDir = await mkdtemp(path.join(os.tmpdir(), 'dawaidesk-e2e-db-'));
  const storageDir = await mkdtemp(path.join(os.tmpdir(), 'dawaidesk-e2e-storage-'));
  const mongoPort = await freePort();
  const apiPort = await freePort();
  const webPort = await freePort();

  const mongoUri = `mongodb://127.0.0.1:${mongoPort}/dawaidesk_e2e`;
  const webUrl = `http://127.0.0.1:${webPort}`;
  const apiUrl = `http://127.0.0.1:${apiPort}`;

  const procs = [];
  const cleanup = async () => {
    for (const p of procs) {
      try { p.kill(); } catch { /* ignore */ }
    }
    await new Promise((r) => setTimeout(r, 400));
    await rm(dbDir, { recursive: true, force: true }).catch(() => {});
    await rm(storageDir, { recursive: true, force: true }).catch(() => {});
  };

  try {
    console.log(`Starting mongod on ${mongoPort}...`);
    const mongod = spawn(mongodBin, ['--dbpath', dbDir, '--port', String(mongoPort), '--bind_ip', '127.0.0.1', '--quiet'], { stdio: 'ignore' });
    procs.push(mongod);
    await waitPort(mongoPort);

    const apiEnv = {
      NODE_ENV: 'development',
      PORT: String(apiPort),
      MONGODB_URI: mongoUri,
      JWT_SECRET: 'e2e-verification-secret-key-at-least-32-chars-long',
      CORS_ORIGINS: webUrl,
      PUBLIC_SITE_URL: webUrl,
      STORAGE_DRIVER: 'local',
      STORAGE_DIR: storageDir,
      RATE_LIMIT_ENABLED: 'false',
      LOG_LEVEL: 'error',
    };

    console.log('Running seed script...');
    await runCmd('npm', ['run', 'seed', '-w', 'apps/api'], ROOT, apiEnv);

    console.log(`Starting built API on ${apiPort}...`);
    const apiProc = spawn(process.execPath, [path.join(ROOT, 'apps/api/dist/server.js')], {
      cwd: path.join(ROOT, 'apps/api'),
      env: { ...process.env, ...apiEnv },
      stdio: 'pipe',
    });
    procs.push(apiProc);
    await waitPort(apiPort);

    console.log(`Starting built Next.js server on ${webPort}...`);
    const nextBin = path.join(ROOT, 'node_modules/next/dist/bin/next');
    const webProc = spawn(process.execPath, [nextBin, 'start', '-p', String(webPort), '-H', '127.0.0.1'], {
      cwd: path.join(ROOT, 'apps/web'),
      env: { ...process.env, API_INTERNAL_URL: apiUrl, NEXT_PUBLIC_SITE_URL: webUrl },
      stdio: 'pipe',
    });
    procs.push(webProc);
    await waitPort(webPort);

    // 1. Verify SSR public pages return 200 and contain live seeded data
    for (const route of ['/', '/about', '/pharmacist', '/inventory', '/compliance', '/contact', '/sitemap.xml', '/robots.txt']) {
      const res = await fetch(`${webUrl}${route}`);
      if (res.status !== 200) throw new Error(`Route ${route} returned ${res.status}`);
    }
    const homeHtml = await (await fetch(`${webUrl}/`)).text();
    if (!homeHtml.includes('Aarogya Medical Store')) throw new Error('Home SSR missing pharmacy name');
    console.log('SSR check passed for all public routes + sitemap + robots.');

    // 2. Verify full live integration through the Next.js /api proxy:
    //    Unauthenticated blocked -> login -> edit profile -> home reflects -> add med -> inventory reflects -> delete med -> gone
    const unauth = await fetch(`${webUrl}/api/admin/overview`);
    if (unauth.status !== 401) throw new Error(`Expected 401 on unauthenticated admin API, got ${unauth.status}`);

    const loginRes = await fetch(`${webUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@aarogyamedical.example', password: 'ChangeMe!2026' }),
    });
    if (loginRes.status !== 200) throw new Error(`Login failed with ${loginRes.status}`);
    const cookie = loginRes.headers.get('set-cookie')?.split(';')[0] ?? '';
    if (!cookie.startsWith('dd_session=')) throw new Error('Missing dd_session cookie');

    // Update pharmacy profile -> verify public homepage reflects it immediately
    const updRes = await fetch(`${webUrl}/api/pharmacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Aarogya Medical Store (Verified Live)' }),
    });
    if (updRes.status !== 200) throw new Error('Profile update failed');
    const updatedHome = await (await fetch(`${webUrl}/`)).text();
    if (!updatedHome.includes('Aarogya Medical Store (Verified Live)')) {
      throw new Error('Updated pharmacy name did not reflect on public website');
    }

    // Add medicine -> verify public inventory reflects it
    const addMed = await fetch(`${webUrl}/api/inventory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: 'E2E Test Vitamin C 500 mg',
        brandName: 'Limcee',
        manufacturer: 'Abbott Healthcare',
        packSize: 'Strip of 15 tablets',
        availability: 'in_stock',
        isPublished: true,
      }),
    });
    if (addMed.status !== 201) throw new Error('Add medicine failed');
    const medId = (await addMed.json()).data.id;

    const invAfterAdd = await (await fetch(`${webUrl}/api/inventory?q=Limcee`)).json();
    if (!invAfterAdd.data.some((m) => m.id === medId)) throw new Error('Added medicine not visible on public inventory');

    // Delete medicine -> verify public inventory no longer displays it
    const delMed = await fetch(`${webUrl}/api/inventory/${medId}`, { method: 'DELETE', headers: { Cookie: cookie } });
    if (delMed.status !== 200) throw new Error('Delete medicine failed');
    const invAfterDel = await (await fetch(`${webUrl}/api/inventory?q=Limcee`)).json();
    if (invAfterDel.data.some((m) => m.id === medId)) throw new Error('Deleted medicine still visible on public inventory');
    console.log('Full integration flow passed (profile update + inventory add/remove + unauthenticated guard).');

    // 3. Responsive layout audit via playwright-core + installed Edge/Chrome across all 8 required widths
    const browserPath = BROWSER_CANDIDATES.find((p) => existsSync(p));
    if (browserPath) {
      const { chromium } = await import('playwright-core');
      const browser = await chromium.launch({
        executablePath: browserPath,
        headless: true,
        args: ['--disable-gpu', '--disable-crash-reporter', '--no-sandbox'],
      });
      const widths = [320, 375, 430, 768, 1024, 1280, 1440, 1920];
      const pagesToAudit = ['/', '/inventory', '/compliance', '/contact', '/admin/login'];
      const overflows = [];

      const context = await browser.newContext();
      const page = await context.newPage();

      for (const route of pagesToAudit) {
        for (const width of widths) {
          await page.setViewportSize({ width, height: 840 });
          await page.goto(`${webUrl}${route}`, { waitUntil: 'networkidle' });
          const metrics = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          if (metrics.scrollWidth > metrics.clientWidth + 1) {
            overflows.push({ route, width, scrollWidth: metrics.scrollWidth, clientWidth: metrics.clientWidth });
          }
        }
      }

      // Sign in via UI and audit authenticated admin pages at 375px and 1280px
      await page.setViewportSize({ width: 1280, height: 840 });
      await page.goto(`${webUrl}/admin/login`, { waitUntil: 'networkidle' });
      await page.fill('#email', 'owner@aarogyamedical.example');
      await page.fill('#password', 'ChangeMe!2026');
      await page.click('button[type="submit"]');
      await page.waitForURL('**/admin', { timeout: 15_000 });

      for (const adminRoute of ['/admin', '/admin/profile', '/admin/licence', '/admin/pharmacist', '/admin/inventory', '/admin/inventory/import', '/admin/qr-code', '/admin/compliance', '/admin/audit-logs', '/admin/settings']) {
        for (const width of [375, 768, 1280]) {
          await page.setViewportSize({ width, height: 840 });
          await page.goto(`${webUrl}${adminRoute}`, { waitUntil: 'networkidle' });
          const metrics = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          if (metrics.scrollWidth > metrics.clientWidth + 1) {
            overflows.push({ route: adminRoute, width, scrollWidth: metrics.scrollWidth, clientWidth: metrics.clientWidth });
          }
        }
      }

      await browser.close();
      if (overflows.length > 0) {
        console.error('Responsive horizontal overflow detected:', overflows);
        process.exitCode = 1;
      } else {
        console.log('Responsive audit PASSED with 0 horizontal overflow across all tested viewports (320px..1920px) and all public + admin pages!');
      }
    } else {
      console.log('No local Chromium/Edge executable found; skipped browser viewport audit.');
    }
  } finally {
    await cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
