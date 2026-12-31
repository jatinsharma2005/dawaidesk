import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../utils/ApiError';
import type { PutOptions, ResolvedObject, StorageDriver } from './types';

const KEY_PATTERN = /^(public|private)\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

/**
 * Stores files on the API server's disk. Files are never exposed by a static
 * file server — they are streamed only through the media routes, which apply
 * visibility and authentication checks.
 */
export class LocalStorageDriver implements StorageDriver {
  readonly name = 'local' as const;
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private fullPath(key: string): string {
    if (!KEY_PATTERN.test(key)) throw ApiError.notFound('File not found.');
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw ApiError.notFound('File not found.');
    return full;
  }

  async put(buffer: Buffer, options: PutOptions) {
    const key = `${options.visibility}/${randomUUID()}.${options.extension}`;
    const full = this.fullPath(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buffer, { flag: 'wx' });
    return { key };
  }

  async resolve(key: string): Promise<ResolvedObject> {
    const full = this.fullPath(key);
    try {
      const info = await stat(full);
      return { kind: 'stream', stream: createReadStream(full), size: info.size };
    } catch {
      throw ApiError.notFound('File not found.');
    }
  }

  async remove(key: string) {
    await rm(this.fullPath(key), { force: true });
  }
}
