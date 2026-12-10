import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import type { Actor } from '../core/audit.service';
import { parse } from '../core/errors';
import { CurrentUser, ReqActor, RequirePermission, type AdminUser } from '../identity/auth';
import { AccountsService } from './accounts.service';

const uuid = new ParseUUIDPipe();
const name = z.string().trim().min(1).max(60);
const createSchema = z
  .object({
    username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/),
    email: z.string().trim().toLowerCase().email().max(254),
    firstName: name,
    lastName: name,
  })
  .strict();
const updateSchema = z.object({ firstName: name.optional(), lastName: name.optional(), email: z.string().trim().toLowerCase().email().max(254).optional() }).strict();
const ownSchema = z.object({ firstName: name, lastName: name }).strict();

@Controller('admin')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  // ---------------------------------------------------------------- own account (any admin)
  @Patch('me/profile')
  @RequirePermission('submissions.read')
  updateOwn(@Body() b: unknown, @CurrentUser() u: AdminUser, @ReqActor() a: Actor) {
    return this.accounts.updateOwn(u.sub, parse(ownSchema, b), a);
  }

  @Post('me/forget-browsers')
  @RequirePermission('submissions.read')
  forgetOwn(@CurrentUser() u: AdminUser, @ReqActor() a: Actor) {
    return this.accounts.forgetBrowsers(u.sub, a, false);
  }

  // ---------------------------------------------------------------- administrators (users.manage)
  @Get('accounts')
  @RequirePermission('users.manage')
  list() {
    return this.accounts.list();
  }

  @Post('accounts')
  @RequirePermission('users.manage')
  create(@Body() b: unknown, @ReqActor() a: Actor) {
    return this.accounts.create(parse(createSchema, b), a);
  }

  @Patch('accounts/:id')
  @RequirePermission('users.manage')
  update(@Param('id', uuid) id: string, @Body() b: unknown, @ReqActor() a: Actor) {
    return this.accounts.update(id, parse(updateSchema, b), a);
  }

  @Post('accounts/:id/disable')
  @RequirePermission('users.manage')
  disable(@Param('id', uuid) id: string, @CurrentUser() u: AdminUser, @ReqActor() a: Actor) {
    return this.accounts.setEnabled(id, false, u.sub, a);
  }

  @Post('accounts/:id/enable')
  @RequirePermission('users.manage')
  enable(@Param('id', uuid) id: string, @CurrentUser() u: AdminUser, @ReqActor() a: Actor) {
    return this.accounts.setEnabled(id, true, u.sub, a);
  }

  @Post('accounts/:id/reset-password')
  @RequirePermission('users.manage')
  resetPassword(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.accounts.resetPassword(id, a);
  }

  @Post('accounts/:id/reset-totp')
  @RequirePermission('users.manage')
  resetTotp(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.accounts.resetTotp(id, a);
  }

  @Post('accounts/:id/forget-browsers')
  @RequirePermission('users.manage')
  forgetBrowsers(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.accounts.forgetBrowsers(id, a);
  }
}
