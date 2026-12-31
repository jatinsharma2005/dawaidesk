import { env } from '../../config/env';
import { CloudinaryStorageDriver } from './cloudinary.driver';
import { LocalStorageDriver } from './local.driver';
import type { StorageDriver } from './types';

let driver: StorageDriver | null = null;

export function getStorage(): StorageDriver {
  if (driver) return driver;
  if (env.STORAGE_DRIVER === 'cloudinary') {
    driver = new CloudinaryStorageDriver({
      cloudName: env.CLOUDINARY_CLOUD_NAME ?? '',
      apiKey: env.CLOUDINARY_API_KEY ?? '',
      apiSecret: env.CLOUDINARY_API_SECRET ?? '',
    });
  } else {
    driver = new LocalStorageDriver(env.STORAGE_DIR);
  }
  return driver;
}

/** Test hook: swap the storage driver. */
export function setStorage(custom: StorageDriver | null) {
  driver = custom;
}

export type { StorageDriver } from './types';
