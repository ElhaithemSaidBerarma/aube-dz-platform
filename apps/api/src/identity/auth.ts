import { CanActivate, ExecutionContext, Injectable, SetMetadata, createParamDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { permissionsForRoles, type Permission } from '@aube/shared';
import { env } from '../core/config';
import { problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { ipHash, clientIp } from '../core/util';
import type { Actor } from '../core/audit.service';

export const IS_PUBLIC = 'aube:public';
export const PERMISSION = 'aube:permission';
/** Route reachable without authentication. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Named permission required by an admin route (technical/03 §3.3.1, D-45). */
export const RequirePermission = (p: Permission) => SetMetadata(PERMISSION, p);

export interface AdminUser {
  id: string;
  sub: string;
  displayName: string;
  email: string;
  roles: string[];
  permissions: Permission[];
  firstName: string;
  lastName: string;
  username: string;
}

export type AuthedRequest = Request & { user?: AdminUser; id?: string };

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().user);

/** Actor for audit events from the current request. */
export const ReqActor = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  return { type: req.user ? 'USER' : 'PUBLIC', userId: req.user?.id ?? null, requestId: req.id, ipHash: ipHash(clientIp(req)) };
});

const jwksUrl = new URL(`${env.KEYCLOAK_INTERNAL_URL ?? env.KEYCLOAK_ISSUER_URL}/protocol/openid-connect/certs`);
const JWKS = createRemoteJWKSet(jwksUrl, { cooldownDuration: 30_000, cacheMaxAge: 10 * 60_000 });

interface KcToken extends JWTPayload {
  realm_access?: { roles?: string[] };
  preferred_username?: string;
  email?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
}

/** users-row status cache (D-46: checked on every request, cached 60 s). */
const userCache = new Map<string, { id: string; status: string; at: number }>();

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw problems.unauthenticated();

    let payload: KcToken;
    try {
      ({ payload } = await jwtVerify<KcToken>(token, JWKS, { issuer: env.KEYCLOAK_ISSUER_URL, audience: env.KEYCLOAK_AUDIENCE, algorithms: ['RS256'] }));
    } catch {
      throw problems.unauthenticated();
    }
    const sub = payload.sub!;
    const roles = payload.realm_access?.roles ?? [];
    const permissions = [...permissionsForRoles(roles)];

    // Just-in-time provisioning + DISABLED check.
    let cached = userCache.get(sub);
    if (!cached || Date.now() - cached.at > 60_000) {
      const email = (payload.email ?? `${payload.preferred_username ?? sub}@unknown.local`).toLowerCase();
      const displayName = payload.name ?? payload.preferred_username ?? email;
      let u = await this.prisma.user.findUnique({ where: { idpSubject: sub } });
      if (!u) {
        if (!roles.includes('admin')) throw problems.forbidden();
        u = await this.prisma.user.upsert({
          where: { email },
          update: { idpSubject: sub, displayName, lastLoginAt: new Date() },
          create: { idpSubject: sub, email, displayName, userType: 'STAFF', lastLoginAt: new Date() },
        });
      } else if (u.displayName !== displayName && (payload.iat ?? 0) * 1000 > u.updatedAt.getTime()) {
        // only a token issued after the last local change may overwrite the name (an older token carries the old name)
        u = await this.prisma.user.update({ where: { id: u.id }, data: { displayName } });
      }
      cached = { id: u.id, status: u.status, at: Date.now() };
      userCache.set(sub, cached);
    }
    if (cached.status !== 'ACTIVE') throw problems.unauthenticated();

    req.user = { id: cached.id, sub, displayName: payload.name ?? payload.preferred_username ?? '', email: payload.email ?? '', roles, permissions, firstName: payload.given_name ?? '', lastName: payload.family_name ?? '', username: payload.preferred_username ?? '' };

    const required = this.reflector.getAllAndOverride<Permission | undefined>(PERMISSION, targets);
    // Deny by default: an authenticated route without a declared permission is refused.
    if (!required || !permissions.includes(required)) throw problems.forbidden();
    return true;
  }
}

export function invalidateUserCache() {
  userCache.clear();
}
