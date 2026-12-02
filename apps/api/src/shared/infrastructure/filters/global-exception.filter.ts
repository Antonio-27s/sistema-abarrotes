import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();
    const status = error instanceof HttpException ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = error instanceof HttpException ? error.getResponse() : null;
    const message =
      typeof body === 'object' && body && 'message' in body
        ? (body as { message: unknown }).message
        : 'Error interno';
    response.status(status).json({
      error: { code: status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR', message },
      meta: {
        requestId: request.header('x-request-id') ?? randomUUID(),
        timestamp: new Date().toISOString(),
      },
    });
  }
}
