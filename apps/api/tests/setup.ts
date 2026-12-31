import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { LocalStorageDriver } from '../src/services/storage/local.driver';
import { setStorage } from '../src/services/storage';

const CANDIDATE_MONGOD_PATHS = [
  process.env.MONGOD_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\6.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\5.0\\bin\\mongod.exe',
  '/usr/bin/mongod',
  '/usr/local/bin/mongod',
].filter((p): p is string => Boolean(p));

function findSystemMongod(): string {
  const found = CANDIDATE_MONGOD_PATHS.find((p) => existsSync(p));
  if (!found) {
    throw new Error('Could not locate mongod binary. Set MONGOD_BINARY or start MongoDB and set TEST_MONGODB_URI.');
  }
  return found;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') return reject(new Error('Could not pick port'));
      const port = addr.port;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForPort(port: number, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await new Promise<boolean>((resolve) => {
      const sock = net.connect({ host: '127.0.0.1', port }, () => {
        sock.destroy();
        resolve(true);
      });
      sock.on('error', () => resolve(false));
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`mongod did not start listening on port ${port} within ${timeoutMs}ms`);
}

export interface TestEnv {
  storageDir: string;
  cleanup: () => Promise<void>;
}

export async function startTestEnv(): Promise<TestEnv> {
  let proc: ChildProcess | null = null;
  let dbDir: string | null = null;
  let uri = process.env.TEST_MONGODB_URI;

  if (!uri) {
    const mongodBin = findSystemMongod();
    const port = await getFreePort();
    dbDir = await mkdtemp(path.join(os.tmpdir(), 'dawaidesk-test-db-'));
    proc = spawn(mongodBin, ['--dbpath', dbDir, '--port', String(port), '--bind_ip', '127.0.0.1', '--quiet'], {
      stdio: 'ignore',
    });
    await waitForPort(port);
    uri = `mongodb://127.0.0.1:${port}/dawaidesk_test`;
  }

  await connectDatabase(uri);
  const storageDir = await mkdtemp(path.join(os.tmpdir(), 'dawaidesk-test-storage-'));
  setStorage(new LocalStorageDriver(storageDir));

  return {
    storageDir,
    async cleanup() {
      await disconnectDatabase();
      if (proc) {
        proc.kill();
        await new Promise((r) => setTimeout(r, 300));
      }
      setStorage(null);
      await rm(storageDir, { recursive: true, force: true });
      if (dbDir) await rm(dbDir, { recursive: true, force: true });
    },
  };
}
