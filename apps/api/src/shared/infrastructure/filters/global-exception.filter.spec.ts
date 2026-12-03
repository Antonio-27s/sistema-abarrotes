import { BadRequestException, Logger, UnauthorizedException } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';

function setup(requestId = 'request-test-1') {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const setHeader = jest.fn();
  const response = { status, setHeader };
  const request = {
    method: 'POST',
    url: '/api/v1/sales',
    originalUrl: '/api/v1/sales',
    header: jest.fn().mockReturnValue(requestId),
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  };
  return { filter: new GlobalExceptionFilter(), host: host as any, status, json, setHeader };
}

describe('GlobalExceptionFilter', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('normaliza errores de validación y conserva requestId, ruta y método', () => {
    const { filter, host, status, json, setHeader } = setup();
    filter.catch(
      new BadRequestException({
        message: ['sku should not be empty', 'precioVenta must be positive'],
        error: 'Bad Request',
        statusCode: 400,
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(setHeader).toHaveBeenCalledWith('x-request-id', 'request-test-1');
    expect(json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'sku should not be empty · precioVenta must be positive',
        details: { validationErrors: ['sku should not be empty', 'precioVenta must be positive'] },
      },
      meta: expect.objectContaining({
        requestId: 'request-test-1',
        path: '/api/v1/sales',
        method: 'POST',
      }),
    });
  });

  it('expone los campos de una validación Zod sin convertirla en error interno', () => {
    const { filter, host, json } = setup();
    filter.catch(
      new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos ingresados',
        fields: { sku: ['Requerido'] },
      }),
      host,
    );

    expect(json.mock.calls[0][0].error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Revisa los datos ingresados',
      details: { fields: { sku: ['Requerido'] } },
    });
  });

  it('traduce los mensajes HTTP genéricos al español', () => {
    const { filter, host, status, json } = setup();
    filter.catch(new UnauthorizedException(), host);

    expect(status).toHaveBeenCalledWith(401);
    expect(json.mock.calls[0][0].error).toEqual({
      code: 'UNAUTHENTICATED',
      message: 'Debes iniciar sesión para continuar',
    });
  });

  it('muestra el mensaje de una regla de negocio de PostgreSQL', () => {
    const { filter, host, status, json } = setup();
    const error = Object.assign(new Error('Raw query failed'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2010',
      meta: {
        code: 'P0001',
        message: 'ERROR: Stock insuficiente para completar la venta\nCONTEXT: PL/pgSQL function',
      },
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json.mock.calls[0][0].error).toEqual({
      code: 'DATABASE_BUSINESS_RULE',
      message: 'Stock insuficiente para completar la venta',
      details: { prismaCode: 'P2010', databaseCode: 'P0001' },
    });
  });

  it('identifica un esquema sin migraciones', () => {
    const { filter, host, json } = setup();
    const error = Object.assign(new Error('Raw query failed'), {
      name: 'PrismaClientKnownRequestError',
      code: 'P2010',
      meta: { code: '42P01', message: 'ERROR: relation "configuracion.empresa" does not exist' },
    });

    filter.catch(error, host);

    expect(json.mock.calls[0][0].error).toEqual({
      code: 'DATABASE_SCHEMA_MISSING',
      message: 'Faltan tablas en la base de datos. Aplica las migraciones pendientes',
      details: { prismaCode: 'P2010', databaseCode: '42P01' },
    });
  });

  it('oculta el detalle interno en producción pero devuelve la referencia', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const { filter, host, status, json } = setup('request-produccion');
      filter.catch(new Error('detalle privado'), host);

      expect(status).toHaveBeenCalledWith(500);
      expect(json.mock.calls[0][0]).toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Error interno de la API. Usa el requestId para revisarlo en los logs del servidor',
        },
        meta: expect.objectContaining({ requestId: 'request-produccion' }),
      });
      expect(Logger.prototype.error).toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
