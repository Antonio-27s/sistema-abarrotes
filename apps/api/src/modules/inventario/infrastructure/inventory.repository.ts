import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { AdjustmentInput, TransferInput } from '../dto/inventory.schemas';
@Injectable()
export class InventoryRepository {
  constructor(private readonly db: PrismaService) {}
  warehouses(branchId: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT id,codigo,nombre,activo FROM inventario.almacen WHERE sucursal_id=${branchId} ORDER BY nombre`,
    );
  }
  stock(branchId: number, warehouseId: number, q: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT e.almacen_id AS "warehouseId",a.nombre AS warehouse,p.id AS "productId",p.sku,p.nombre AS product,u.simbolo AS unit,e.stock_actual AS "currentStock",e.stock_reservado AS "reservedStock",e.stock_actual-e.stock_reservado AS "availableStock",e.costo_promedio AS "averageCost",p.stock_minimo AS "minimumStock",round(e.stock_actual*e.costo_promedio,2) AS "stockValue" FROM inventario.existencia e JOIN inventario.almacen a ON a.id=e.almacen_id JOIN maestros.producto p ON p.id=e.producto_id JOIN maestros.unidad_medida u ON u.codigo=p.unidad_medida_codigo WHERE a.sucursal_id=${branchId} AND (${warehouseId}=0 OR a.id=${warehouseId}) AND (${q}='' OR p.nombre ILIKE ${`%${q}%`} OR p.sku ILIKE ${`%${q}%`}) ORDER BY p.nombre`,
    );
  }
  saveWarehouse(data: object, userId: number, requestId: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_guardar_almacen(${JSON.stringify(data)}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
    );
  }
  adjust(x: AdjustmentInput, userId: number, requestId: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_registrar_ajuste(${x.warehouseId}::bigint,${x.productId}::bigint,${x.nature}::char,${x.quantity}::numeric,${x.cost}::numeric,${x.reason},${userId}::bigint,${requestId}::uuid)`,
    );
  }
  transfer(x: TransferInput, userId: number, requestId: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_transferir_stock(${x.sourceWarehouseId}::bigint,${x.targetWarehouseId}::bigint,${x.productId}::bigint,${x.quantity}::numeric,${userId}::bigint,${requestId}::uuid)`,
    );
  }
  kardex(branchId: number, productId: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT m.id,m.fecha,a.nombre AS warehouse,m.tipo_movimiento AS type,m.naturaleza AS nature,m.cantidad,m.costo_unitario AS "unitCost",m.saldo_cantidad AS balance,m.motivo FROM inventario.movimiento m JOIN inventario.almacen a ON a.id=m.almacen_id WHERE a.sucursal_id=${branchId} AND m.producto_id=${productId} ORDER BY m.fecha DESC,m.id DESC LIMIT 200`,
    );
  }
}
