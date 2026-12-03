import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

type NormalizedError = {
  status: number;
  code: string;
  message: string;
  details?: unknown;
};

const HTTP_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  422: 'VALIDATION_ERROR',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

const HTTP_MESSAGES: Record<number, string> = {
  400: 'La solicitud contiene datos inválidos',
  401: 'Debes iniciar sesión para continuar',
  403: 'No tienes permiso para realizar esta operación',
  404: 'No se encontró el recurso solicitado',
  409: 'La operación entra en conflicto con el estado actual',
  413: 'El contenido enviado es demasiado grande',
  422: 'Revisa los datos ingresados',
  429: 'Se realizaron demasiadas solicitudes',
  500: 'Error interno de la API',
  503: 'El servicio no está disponible temporalmente',
};

const GENERIC_HTTP_MESSAGES = new Set([
  'Bad Request',
  'Unauthorized',
  'Forbidden',
  'Not Found',
  'Conflict',
  'Payload Too Large',
  'Too Many Requests',
  'Internal Server Error',
  'Service Unavailable',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asText(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const messages = value.filter((item): item is string => typeof item === 'string' && !!item.trim());
    if (messages.length) return messages.join(' · ');
  }
  return undefined;
}

function cleanDatabaseMessage(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const firstLine = value
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('CONTEXT:') && !line.startsWith('SQL statement'));
  return firstLine?.replace(/^ERROR:\s*/i, '').slice(0, 500);
}

function databaseMessageFrom(error: Error, meta?: Record<string, unknown>): string | undefined {
  const fromMeta = typeof meta?.message === 'string' ? meta.message : undefined;
  if (fromMeta) return cleanDatabaseMessage(fromMeta);
  const match = /Message:\s*`([^`]+)`/s.exec(error.message);
  return cleanDatabaseMessage(match?.[1]);
}

function normalizeHttpException(error: HttpException): NormalizedError {
  const status = error.getStatus();
  const response = error.getResponse();
  let code = HTTP_CODES[status] ?? 'REQUEST_ERROR';
  let message = HTTP_MESSAGES[status] ?? 'No se pudo completar la solicitud';
  let details: unknown;

  if (typeof response === 'string') {
    message = response;
  } else if (isRecord(response)) {
    const responseMessage = asText(response.message);
    if (responseMessage && !GENERIC_HTTP_MESSAGES.has(responseMessage)) message = responseMessage;
    if (typeof response.code === 'string') code = response.code;

    if (Array.isArray(response.message)) {
      code = typeof response.code === 'string' ? response.code : 'VALIDATION_ERROR';
      details = { validationErrors: response.message };
    }

    if (response.fields !== undefined) {
      code = typeof response.code === 'string' ? response.code : 'VALIDATION_ERROR';
      if (!responseMessage) message = 'Revisa los datos ingresados';
      details = { fields: response.fields };
    } else if (response.details !== undefined) {
      details = response.details;
    }
  }

  return { status, code, message, details };
}

function normalizePrismaError(error: Error): NormalizedError | null {
  const prismaCode =
    'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : undefined;
  const meta =
    'meta' in error && isRecord((error as { meta?: unknown }).meta)
      ? (error as { meta: Record<string, unknown> }).meta
      : undefined;

  if (error.name === 'PrismaClientInitializationError') {
    return {
      status: HttpStatus.SERVICE_UNAVAILABLE,
      code: 'DATABASE_UNAVAILABLE',
      message: 'No se pudo conectar con la base de datos',
      details: { prismaCode },
    };
  }

  if (error.name === 'PrismaClientValidationError') {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'DATABASE_QUERY_INVALID',
      message: 'La API generó una consulta inválida para la base de datos',
      details: { prismaCode },
    };
  }

  if (error.name !== 'PrismaClientKnownRequestError') return null;

  if (prismaCode === 'P2002') {
    return {
      status: HttpStatus.CONFLICT,
      code: 'DUPLICATE_RECORD',
      message: 'Ya existe un registro con los mismos datos',
      details: { prismaCode, target: meta?.target },
    };
  }

  if (prismaCode === 'P2003') {
    return {
      status: HttpStatus.CONFLICT,
      code: 'FOREIGN_KEY_CONFLICT',
      message: 'La operación hace referencia a un registro inexistente o en uso',
      details: { prismaCode, field: meta?.field_name },
    };
  }

  if (prismaCode === 'P2025') {
    return {
      status: HttpStatus.NOT_FOUND,
      code: 'RECORD_NOT_FOUND',
      message: 'No se encontró el registro solicitado',
      details: { prismaCode },
    };
  }

  if (prismaCode === 'P2010') {
    const databaseCode = typeof meta?.code === 'string' ? meta.code : undefined;
    const databaseMessage = databaseMessageFrom(error, meta);

    if (databaseCode === '42P01') {
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'DATABASE_SCHEMA_MISSING',
        message: 'Faltan tablas en la base de datos. Aplica las migraciones pendientes',
        details: { prismaCode, databaseCode },
      };
    }

    if (databaseCode === 'P0001') {
      return {
        status: HttpStatus.CONFLICT,
        code: 'DATABASE_BUSINESS_RULE',
        message: databaseMessage ?? 'La operación fue rechazada por una regla de negocio',
        details: { prismaCode, databaseCode },
      };
    }

    if (databaseCode === '23505') {
      return {
        status: HttpStatus.CONFLICT,
        code: 'DUPLICATE_RECORD',
        message: 'Ya existe un registro con los mismos datos',
        details: { prismaCode, databaseCode },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'DATABASE_QUERY_ERROR',
      message: 'La base de datos rechazó la consulta',
      details: { prismaCode, databaseCode },
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: 'DATABASE_ERROR',
    message: 'Ocurrió un error de base de datos',
    details: { prismaCode },
  };
}

function normalizeUnknownError(error: unknown): NormalizedError {
  if (error instanceof Error) {
    const prismaError = normalizePrismaError(error);
    if (prismaError) return prismaError;

    if (process.env.NODE_ENV !== 'production') {
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'INTERNAL_ERROR',
        message: `Error interno: ${error.message}`,
        details: { name: error.name },
      };
    }
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: 'INTERNAL_ERROR',
    message: 'Error interno de la API. Usa el requestId para revisarlo en los logs del servidor',
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const normalized =
      error instanceof HttpException ? normalizeHttpException(error) : normalizeUnknownError(error);
    const requestId = request.header('x-request-id')?.trim() || randomUUID();
    const path = request.originalUrl ?? request.url;
    const method = request.method;
    const logLine = `${method} ${path} -> ${normalized.status} ${normalized.code} requestId=${requestId} ${normalized.message}`;

    response.setHeader('x-request-id', requestId);

    if (normalized.status >= 500) {
      this.logger.error(logLine, error instanceof Error ? error.stack : undefined);
    } else {
      this.logger.warn(logLine);
    }

    response.status(normalized.status).json({
      error: {
        code: normalized.code,
        message: normalized.message,
        ...(normalized.details === undefined ? {} : { details: normalized.details }),
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
        path,
        method,
      },
    });
  }
}
