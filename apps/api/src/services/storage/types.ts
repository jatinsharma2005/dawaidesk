import type { Readable } from 'node:stream';

export type Visibility = 'public' | 'private';

export interface PutOptions {
  visibility: Visibility;
  mimeType: string;
  extension: string;
}

export type ResolvedObject =
  | { kind: 'stream'; stream: Readable; size?: number }
  | { kind: 'redirect'; url: string };

export interface StorageDriver {
  readonly name: 'local' | 'cloudinary';
  put(buffer: Buffer, options: PutOptions): Promise<{ key: string }>;
  resolve(key: string, options: { visibility: Visibility; mimeType: string }): Promise<ResolvedObject>;
  remove(key: string, options: { visibility: Visibility; mimeType: string }): Promise<void>;
}
