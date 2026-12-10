import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import type { ZodError, ZodTypeAny, z } from 'zod';
import { logger } from './logger';

/** RFC 9457 Problem Details with a stable `code`. */
export class Problem extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly detail?: string,
    public readonly errors?: Array<{ key: string; message: string }>,
    public readonly headers?: Record<string, string>,
  ) {
    super(code);
  }
}

export const problems = {
  validation: (errors: Array<{ key: string; message: string }>, detail?: string) => new Problem(400, 'VALIDATION_FAILED', detail, errors),
  notFound: (code = 'NOT_FOUND') => new Problem(404, code),
  conflict: (code = 'ROW_VERSION_CONFLICT', detail?: string) => new Problem(409, code, detail),
  unprocessable: (code: string, detail?: string) => new Problem(422, code, detail),
  forbidden: () => new Problem(403, 'PERMISSION_DENIED'),
  unauthenticated: () => new Problem(401, 'UNAUTHENTICATED'),
};

export function zodErrors(e: ZodError) {
  return e.issues.map((i) => ({ key: i.path.join('.') || '_', message: i.message }));
}

export function parse<S extends ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const r = schema.safeParse(input);
  if (!r.success) throw problems.validation(zodErrors(r.error));
  return r.data;
}

const TITLES: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthenticated',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
  413: 'Payload too large',
  422: 'Unprocessable',
  423: 'Locked',
  429: 'Too many requests',
  500: 'Internal error',
};

@Catch()
export class ProblemFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    let status = 500;
    let code = 'INTERNAL_ERROR';
    let detail: string | undefined;
    let errors: Problem['errors'];
    if (exception instanceof Problem) {
      status = exception.status;
      code = exception.code;
      detail = exception.detail;
      errors = exception.errors;
      if (exception.headers) for (const [k, v] of Object.entries(exception.headers)) res.setHeader(k, v);
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = status === 400 ? 'VALIDATION_FAILED' : status === 404 ? 'NOT_FOUND' : status === 413 ? 'UPLOAD_REJECTED' : status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'PERMISSION_DENIED' : 'HTTP_' + status;
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2025') {
      status = 404;
      code = 'NOT_FOUND';
    } else if ((exception as { type?: string })?.type === 'entity.too.large') {
      status = 413;
      code = 'UPLOAD_REJECTED';
    } else {
      logger.error({ err: exception, reqId: req.id }, 'unhandled error');
    }
    if (res.headersSent) return;
    res
      .status(status)
      .type('application/problem+json')
      .json({
        type: `https://aube-dz.com/errors/${code.toLowerCase().replace(/_/g, '-')}`,
        title: TITLES[status] ?? 'Error',
        status,
        code,
        ...(detail ? { detail } : {}),
        ...(errors ? { errors } : {}),
        requestId: req.id,
      });
  }
}
