import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { CreateTransferInput, ReceiveTransferInput } from '../dto/transfers.schemas';
@Injectable()
export class TransfersRepository {
  constructor(private readonly db: PrismaService) {}
  catalogs(branch: number, sourceWarehouse: number) {
    return Promise.all([
      this.db.$queryRaw(
        Prisma.sql`SELECT a.id,a.sucursal_id AS "branchId",a.codigo,a.nombre,s.nombre AS branch FROM inventario.almacen a JOIN configuracion.sucursal s ON s.id=a.sucursal_id WHERE a.activo ORDER BY s.nombre,a.nombre`,
      ),
      sourceWarehouse
        ? this.db.$queryRaw(
            Prisma.sql`SELECT p.id,p.sku,p.nombre AS name,e.stock_actual-e.stock_reservado AS stock,u.simbolo AS unit FROM inventario.existencia e JOIN maestros.producto p ON p.id=e.producto_id JOIN maestros.unidad_medida u ON u.codigo=p.unidad_medida_codigo WHERE e.almacen_id=${sourceWarehouse} AND e.stock_actual-e.stock_reservado>0 AND p.activo ORDER BY p.nombre`,
          )
        : Promise.resolve([]),
    ]).then(([warehouses, products]) => ({ warehouses, products }));
  }
  inTransit(branch: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT t.uuid::text,t.numero AS number,t.fecha_envio AS "sentAt",t.fecha_entrega_estimada AS "expectedDeliveryDate",CURRENT_DATE-t.fecha_envio::date AS "daysInTransit",t.fecha_entrega_estimada<CURRENT_DATE AS overdue,so.nombre AS "sourceBranch",ao.nombre AS "sourceWarehouse",sd.nombre AS "targetBranch",ad.nombre AS "targetWarehouse",p.sku,p.nombre AS product,d.cantidad_enviada-d.cantidad_recibida AS "pendingQuantity",d.costo_unitario AS "unitCost",round((d.cantidad_enviada-d.cantidad_recibida)*d.costo_unitario,2) AS value,COALESCE((SELECT string_agg(l.numero_lote,', ' ORDER BY l.fecha_vencimiento NULLS LAST,l.id) FROM inventario.transferencia_detalle_lote dl JOIN inventario.lote l ON l.id=dl.lote_id WHERE dl.transferencia_detalle_id=d.id),'') AS lots FROM inventario.transferencia t JOIN inventario.transferencia_detalle d ON d.transferencia_id=t.id JOIN maestros.producto p ON p.id=d.producto_id JOIN inventario.almacen ao ON ao.id=t.almacen_origen_id JOIN inventario.almacen ad ON ad.id=t.almacen_destino_id JOIN configuracion.sucursal so ON so.id=t.sucursal_origen_id JOIN configuracion.sucursal sd ON sd.id=t.sucursal_destino_id WHERE t.estado IN('ENVIADA','RECIBIDA_PARCIAL') AND d.cantidad_recibida<d.cantidad_enviada AND (t.sucursal_origen_id=${branch} OR t.sucursal_destino_id=${branch}) ORDER BY overdue DESC,t.fecha_envio,p.nombre`,
    );
  }
  list(branch: number, status: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT t.id,t.uuid::text,t.numero AS number,t.estado AS status,t.fecha_creacion AS "createdAt",t.fecha_envio AS "sentAt",t.fecha_recepcion AS "receivedAt",t.fecha_entrega_estimada AS "expectedDeliveryDate",CASE WHEN t.estado IN('ENVIADA','RECIBIDA_PARCIAL') AND t.fecha_entrega_estimada<CURRENT_DATE THEN true ELSE false END AS overdue,CASE WHEN t.fecha_envio IS NOT NULL THEN CURRENT_DATE-t.fecha_envio::date ELSE 0 END AS "daysInTransit",ao.nombre AS "sourceWarehouse",ad.nombre AS "targetWarehouse",so.nombre AS "sourceBranch",sd.nombre AS "targetBranch",u.nombre AS creator,count(d.id) AS items,sum(d.cantidad_enviada) AS sent,sum(d.cantidad_recibida) AS received,sum(d.cantidad_aceptada) AS accepted FROM inventario.transferencia t JOIN inventario.almacen ao ON ao.id=t.almacen_origen_id JOIN inventario.almacen ad ON ad.id=t.almacen_destino_id JOIN configuracion.sucursal so ON so.id=t.sucursal_origen_id JOIN configuracion.sucursal sd ON sd.id=t.sucursal_destino_id JOIN seguridad.usuario u ON u.id=t.usuario_creacion_id JOIN inventario.transferencia_detalle d ON d.transferencia_id=t.id WHERE (${branch}=0 OR t.sucursal_origen_id=${branch} OR t.sucursal_destino_id=${branch}) AND (${status}='' OR t.estado=${status}) GROUP BY t.id,ao.id,ad.id,so.id,sd.id,u.id ORDER BY t.fecha_creacion DESC`,
    );
  }
  async detail(uuid: string, branch: number) {
    const h = await this.db.$queryRaw<Array<Record<string, unknown>>>(
      Prisma.sql`SELECT t.id AS "internalId",t.uuid::text,t.numero AS number,t.estado AS status,t.observacion,t.fecha_creacion AS "createdAt",t.fecha_envio AS "sentAt",t.fecha_recepcion AS "receivedAt",t.fecha_entrega_estimada AS "expectedDeliveryDate",CASE WHEN t.estado IN('ENVIADA','RECIBIDA_PARCIAL') AND t.fecha_entrega_estimada<CURRENT_DATE THEN true ELSE false END AS overdue,uc.nombre AS creator,ue.nombre AS sender,ur.nombre AS receiver,t.sucursal_origen_id AS "sourceBranchId",t.sucursal_destino_id AS "targetBranchId",t.almacen_origen_id AS "sourceWarehouseId",t.almacen_destino_id AS "targetWarehouseId",ao.nombre AS "sourceWarehouse",ad.nombre AS "targetWarehouse",so.nombre AS "sourceBranch",sd.nombre AS "targetBranch" FROM inventario.transferencia t JOIN inventario.almacen ao ON ao.id=t.almacen_origen_id JOIN inventario.almacen ad ON ad.id=t.almacen_destino_id JOIN configuracion.sucursal so ON so.id=t.sucursal_origen_id JOIN configuracion.sucursal sd ON sd.id=t.sucursal_destino_id JOIN seguridad.usuario uc ON uc.id=t.usuario_creacion_id LEFT JOIN seguridad.usuario ue ON ue.id=t.usuario_envio_id LEFT JOIN seguridad.usuario ur ON ur.id=t.usuario_recepcion_id WHERE t.uuid=${uuid}::uuid AND (t.sucursal_origen_id=${branch} OR t.sucursal_destino_id=${branch})`,
    );
    if (!h[0]) return null;
    const id = Number(h[0].internalId);
    delete h[0].internalId;
    const items = await this.db.$queryRaw(
      Prisma.sql`SELECT d.id,p.id AS "productId",p.sku,p.nombre AS product,d.cantidad_solicitada AS requested,d.cantidad_enviada AS sent,d.cantidad_recibida AS received,d.cantidad_aceptada AS accepted,COALESCE(l.lots,'[]') AS lots FROM inventario.transferencia_detalle d JOIN maestros.producto p ON p.id=d.producto_id LEFT JOIN LATERAL(SELECT jsonb_agg(jsonb_build_object('lotNumber',lt.numero_lote,'expirationDate',lt.fecha_vencimiento,'sent',dl.cantidad_enviada,'received',dl.cantidad_recibida)) AS lots FROM inventario.transferencia_detalle_lote dl JOIN inventario.lote lt ON lt.id=dl.lote_id WHERE dl.transferencia_detalle_id=d.id) l ON true WHERE d.transferencia_id=${id} ORDER BY p.nombre`,
    );
    const receptions = await this.db.$queryRaw(
      Prisma.sql`SELECT r.id,r.fecha AS date,u.nombre AS user,r.observacion AS observation,COALESCE(jsonb_agg(jsonb_build_object('product',p.nombre,'quantity',rd.cantidad,'condition',rd.condicion,'reason',rd.motivo)) FILTER(WHERE rd.recepcion_id IS NOT NULL),'[]') AS items FROM inventario.transferencia_recepcion r JOIN seguridad.usuario u ON u.id=r.usuario_id LEFT JOIN inventario.transferencia_recepcion_detalle rd ON rd.recepcion_id=r.id LEFT JOIN inventario.transferencia_detalle td ON td.id=rd.transferencia_detalle_id LEFT JOIN maestros.producto p ON p.id=td.producto_id WHERE r.transferencia_id=${id} GROUP BY r.id,u.id ORDER BY r.fecha`,
    );
    return { ...h[0], items, receptions };
  }
  async internalId(uuid: string, branch: number, side: 'ORIGIN' | 'DESTINATION' | 'ANY') {
    const x = await this.db.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT id FROM inventario.transferencia WHERE uuid=${uuid}::uuid AND (${side}='ANY' AND (sucursal_origen_id=${branch} OR sucursal_destino_id=${branch}) OR ${side}='ORIGIN' AND sucursal_origen_id=${branch} OR ${side}='DESTINATION' AND sucursal_destino_id=${branch})`,
    );
    return x[0] ? Number(x[0].id) : null;
  }
  async sourceBelongsToBranch(warehouse: number, branch: number) {
    const x = await this.db.$queryRaw<Array<{ allowed: boolean }>>(
      Prisma.sql`SELECT EXISTS(SELECT 1 FROM inventario.almacen WHERE id=${warehouse} AND sucursal_id=${branch} AND activo) AS allowed`,
    );
    return Boolean(x[0]?.allowed);
  }
  create(x: CreateTransferInput, user: number, request: string) {
    const h = {
      almacen_origen_id: x.sourceWarehouseId,
      almacen_destino_id: x.targetWarehouseId,
      observacion: x.observation,
      fecha_entrega_estimada: x.expectedDeliveryDate,
    };
    const d = x.items.map((i) => ({ producto_id: i.productId, cantidad: i.quantity }));
    return this.db.$queryRaw<Array<{ uuid: string }>>(
      Prisma.sql`SELECT inventario.sp_crear_transferencia(${JSON.stringify(h)}::jsonb,${JSON.stringify(d)}::jsonb,${user}::bigint,${request}::uuid) AS uuid`,
    );
  }
  update(id: number, x: CreateTransferInput, user: number, request: string) {
    const h = {
      almacen_origen_id: x.sourceWarehouseId,
      almacen_destino_id: x.targetWarehouseId,
      observacion: x.observation,
      fecha_entrega_estimada: x.expectedDeliveryDate,
    };
    const d = x.items.map((i) => ({ producto_id: i.productId, cantidad: i.quantity }));
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_actualizar_transferencia(${id}::bigint,${JSON.stringify(h)}::jsonb,${JSON.stringify(d)}::jsonb,${user}::bigint,${request}::uuid)`,
    );
  }
  send(id: number, user: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_enviar_transferencia(${id}::bigint,${user}::bigint,${request}::uuid)`,
    );
  }
  receive(id: number, x: ReceiveTransferInput, user: number, request: string) {
    const items = x.items.map((i) => ({
      detalle_id: i.detailId,
      cantidad: i.quantity,
      condicion: i.condition,
      motivo: i.reason,
    }));
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_recibir_transferencia(${id}::bigint,${JSON.stringify(items)}::jsonb,${x.observation ?? ''},${user}::bigint,${request}::uuid) AS status`,
    );
  }
  cancel(id: number, reason: string, user: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT inventario.sp_cancelar_transferencia(${id}::bigint,${reason},${user}::bigint,${request}::uuid)`,
    );
  }
}
