import { randomUUID } from 'node:crypto';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import type { PutOptions, ResolvedObject, StorageDriver, Visibility } from './types';

/**
 * Cloudinary driver.
 *  - public assets (logo, pharmacist photo) use delivery type "upload"
 *  - private documents use delivery type "authenticated" and are only ever
 *    served through a short-lived signed download URL after the API has
 *    checked the caller's session and permissions.
 */
export class CloudinaryStorageDriver implements StorageDriver {
  readonly name = 'cloudinary' as const;

  constructor(config: { cloudName: string; apiKey: string; apiSecret: string }) {
    cloudinary.config({
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
      secure: true,
    });
  }

  private resourceType(mimeType: string): 'image' | 'raw' {
    return mimeType.startsWith('image/') ? 'image' : 'raw';
  }

  private deliveryType(visibility: Visibility): 'upload' | 'authenticated' {
    return visibility === 'public' ? 'upload' : 'authenticated';
  }

  async put(buffer: Buffer, options: PutOptions) {
    const resourceType = this.resourceType(options.mimeType);
    const publicId = `dawaidesk/${options.visibility}/${randomUUID()}${resourceType === 'raw' ? `.${options.extension}` : ''}`;
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { public_id: publicId, resource_type: resourceType, type: this.deliveryType(options.visibility), overwrite: false },
        (error, res) => (error || !res ? reject(error ?? new Error('Upload failed')) : resolve(res)),
      );
      stream.end(buffer);
    });
    return { key: result.public_id };
  }

  async resolve(key: string, options: { visibility: Visibility; mimeType: string }): Promise<ResolvedObject> {
    const resourceType = this.resourceType(options.mimeType);
    if (options.visibility === 'public') {
      return { kind: 'redirect', url: cloudinary.url(key, { resource_type: resourceType, secure: true }) };
    }
    const format = resourceType === 'raw' ? '' : options.mimeType.split('/')[1];
    const url = cloudinary.utils.private_download_url(key, format, {
      resource_type: resourceType,
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 120,
    });
    return { kind: 'redirect', url };
  }

  async remove(key: string, options: { visibility: Visibility; mimeType: string }) {
    await cloudinary.uploader.destroy(key, {
      resource_type: this.resourceType(options.mimeType),
      type: this.deliveryType(options.visibility),
    });
  }
}
