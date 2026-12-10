import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { Readable } from 'node:stream';
import { env } from '../core/config';
import { logger } from '../core/logger';

/**
 * StorageAdapter (ADR-006): only the S3 API, no engine-specific features.
 * Private bucket = applicant/admin documents (quarantine until CLEAN); public media bucket = page images.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly s3 = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  });
  readonly privateBucket = env.S3_BUCKET;
  readonly mediaBucket = env.S3_PUBLIC_MEDIA_BUCKET;

  async onModuleInit() {
    for (const b of [this.privateBucket, this.mediaBucket]) {
      try {
        await this.s3.send(new HeadBucketCommand({ Bucket: b }));
      } catch {
        try {
          await this.s3.send(new CreateBucketCommand({ Bucket: b }));
          logger.info({ bucket: b }, 'bucket created');
        } catch (e) {
          logger.warn({ bucket: b, err: (e as Error).message }, 'bucket check failed');
        }
      }
    }
  }

  async put(bucket: string, key: string, body: Buffer, contentType: string) {
    await this.s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
  }

  async getStream(bucket: string, key: string): Promise<{ stream: Readable; length?: number }> {
    const r = await this.s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return { stream: r.Body as Readable, length: r.ContentLength };
  }

  async getBuffer(bucket: string, key: string): Promise<Buffer> {
    const { stream } = await this.getStream(bucket, key);
    const chunks: Buffer[] = [];
    for await (const c of stream) chunks.push(Buffer.from(c));
    return Buffer.concat(chunks);
  }

  async delete(bucket: string, key: string) {
    await this.s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  async ping(): Promise<boolean> {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.privateBucket }));
      return true;
    } catch {
      return false;
    }
  }
}
