import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
@Injectable()
export class PricingRepository {
  constructor(private readonly db: PrismaService) {}
  presentations(product: number, list: number | null) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT pp.id,pp.codigo AS code,pp.nombre AS name,pp.codigo_barras AS barcode,pp.unidad_medida_codigo AS "unitCode",u.nombre AS unit,pp.factor_conversion AS "conversionFactor",maestros.fn_precio_venta(pp.producto_id,pp.id,${list}::bigint) AS "salePrice",pp.activo AS active FROM maestros.producto_presentacion pp JOIN maestros.unidad_medida u ON u.codigo=pp.unidad_medida_codigo WHERE pp.producto_id=${product} ORDER BY pp.factor_conversion`,
    );
  }
  lists(branch: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT lp.id,lp.codigo AS code,lp.nombre AS name,lp.es_predeterminada AS "isDefault",lp.activo AS active,count(d.id) AS items FROM maestros.lista_precio lp LEFT JOIN maestros.lista_precio_detalle d ON d.lista_precio_id=lp.id WHERE lp.sucursal_id=${branch} GROUP BY lp.id ORDER BY lp.es_predeterminada DESC,lp.nombre`,
    );
  }
  items(list: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT d.producto_id AS "productId",p.sku,p.nombre AS product,d.presentacion_id AS "presentationId",pp.nombre AS presentation,d.precio AS price FROM maestros.lista_precio_detalle d JOIN maestros.producto p ON p.id=d.producto_id LEFT JOIN maestros.producto_presentacion pp ON pp.id=d.presentacion_id WHERE d.lista_precio_id=${list} ORDER BY p.nombre,pp.factor_conversion NULLS FIRST`,
    );
  }
  async save(kind: 'presentation' | 'list', data: object, user: number, request: string) {
    const payload = JSON.stringify(data);
    const rows =
      kind === 'presentation'
        ? await this.db.$queryRaw<Array<{ id: bigint }>>(
            Prisma.sql`SELECT maestros.sp_guardar_presentacion(${payload}::jsonb,${user}::bigint,${request}::uuid) AS id`,
          )
        : await this.db.$queryRaw<Array<{ id: bigint }>>(
            Prisma.sql`SELECT maestros.sp_guardar_lista_precio(${payload}::jsonb,${user}::bigint,${request}::uuid) AS id`,
          );
    return Number(rows[0].id);
  }
}
