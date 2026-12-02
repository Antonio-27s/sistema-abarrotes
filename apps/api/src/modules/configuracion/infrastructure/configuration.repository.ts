import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
@Injectable()
export class ConfigurationRepository {
  constructor(private readonly db: PrismaService) {}
  companies() {
    return this.db
      .$queryRaw`SELECT id,codigo,ruc,razon_social AS "razonSocial",nombre_comercial AS "nombreComercial",direccion_fiscal AS "direccionFiscal",ubigeo,telefono,email::text,porcentaje_igv AS "porcentajeIgv",precios_incluyen_igv AS "preciosIncluyenIgv",activo FROM configuracion.empresa ORDER BY id`;
  }
  branches(companyId: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT id,empresa_id AS "empresaId",codigo,nombre,direccion,ubigeo,es_principal AS "esPrincipal",activo FROM configuracion.sucursal WHERE empresa_id=${companyId} ORDER BY es_principal DESC,nombre`,
    );
  }
  async save(type: 'empresa' | 'sucursal', data: object, userId: number, requestId: string) {
    const payload = JSON.stringify(data);
    const rows =
      type === 'empresa'
        ? await this.db.$queryRaw<Array<{ id: bigint }>>(
            Prisma.sql`SELECT configuracion.sp_guardar_empresa(${payload}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
          )
        : await this.db.$queryRaw<Array<{ id: bigint }>>(
            Prisma.sql`SELECT configuracion.sp_guardar_sucursal(${payload}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
          );
    return Number(rows[0].id);
  }
}
