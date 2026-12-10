import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { Public } from '../identity/auth';
import { StorageService } from '../infrastructure/storage.service';

/** Public page-builder images (public media bucket only; validated and re-encoded on upload). */
@Public()
@Controller('media')
export class MediaPublicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Get(':name')
  async get(@Param('name') name: string, @Res() res: Response) {
    if (!/^[a-z0-9-]+\.(webp|jpg|png)$/.test(name)) throw problems.notFound();
    const asset = await this.prisma.mediaAsset.findUnique({ where: { storageKey: `media/${name}` } });
    if (!asset || asset.deletedAt) throw problems.notFound();
    const { stream, length } = await this.storage.getStream(this.storage.mediaBucket, asset.storageKey);
    res.setHeader('Content-Type', asset.mime);
    if (length) res.setHeader('Content-Length', String(length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    stream.pipe(res);
  }
}
