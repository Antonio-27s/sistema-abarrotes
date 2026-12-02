import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { LotsQuery, WasteInput } from '../dto/lots.schemas';
@Injectable()
export class LotsRepository {
  constructor(private readonly db: PrismaService) {}
  list(q: LotsQuery) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT almacen_id AS "warehouseId",almacen,producto_id AS "productId",sku,producto AS product,lote_id AS "lotId",numero_lote AS "lotNumber",fecha_fabricacion AS "manufactureDate",fecha_vencimiento AS "expirationDate",stock_actual AS stock,dias_para_vencer AS "daysToExpire",estado AS status FROM reportes.v_lotes_vencimiento WHERE sucursal_id=${q.branchId} AND (${q.warehouseId ?? 0}=0 OR almacen_id=${q.warehouseId ?? 0}) AND (${q.status}='' OR estado=${q.status}) AND (${q.q}='' OR producto ILIKE ${`%${q.q}%`} OR sku ILIKE ${`%${q.q}%`} OR numero_lote ILIKE ${`%${q.q}%`}) ORDER BY fecha_vencimiento NULLS LAST,producto`,
    );
  }
  fefo(warehouse: number, product: number, quantity: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT lote_id AS "lotId",numero_lote AS "lotNumber",fecha_vencimiento AS "expirationDate",cantidad FROM inventario.fn_lotes_fefo(${warehouse}::bigint,${product}::bigint,${quantity}::numeric)`,
    );
  }
  waste(x: WasteInput, user: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_registrar_merma_lote(${x.warehouseId}::bigint,${x.lotId}::bigint,${x.quantity}::numeric,${x.reason},${user}::bigint,${request}::uuid) AS id`,
    );
  }
}
