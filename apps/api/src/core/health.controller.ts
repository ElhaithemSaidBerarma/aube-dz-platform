import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { env } from './config';
import { PrismaService } from './prisma.service';
import { Public } from '../identity/auth';
import { StorageService } from '../infrastructure/storage.service';
import { AntivirusService } from '../infrastructure/antivirus.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly av: AntivirusService,
  ) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /** Internal only (blocked by Nginx): per-dependency ok/fail, no hostnames or errors. */
  @Get('ready')
  async ready(@Res({ passthrough: true }) res: Response) {
    const check = async (fn: () => Promise<unknown>) => {
      try {
        const r = await fn();
        return r === false ? 'fail' : 'ok';
      } catch {
        return 'fail';
      }
    };
    const result = {
      database: await check(() => this.prisma.$queryRaw`SELECT 1`),
      storage: await check(() => this.storage.ping()),
      antivirus: await check(() => this.av.ping()),
      keycloak: await check(async () => {
        const r = await fetch(`${env.KEYCLOAK_INTERNAL_URL ?? env.KEYCLOAK_ISSUER_URL}/protocol/openid-connect/certs`, { signal: AbortSignal.timeout(3000) });
        return r.ok;
      }),
    };
    const ok = result.database === 'ok' && result.storage === 'ok' && result.keycloak === 'ok';
    res.status(ok ? 200 : 503);
    return { status: ok ? 'ok' : 'degraded', ...result };
  }
}
