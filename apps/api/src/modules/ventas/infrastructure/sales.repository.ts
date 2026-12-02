import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { RegisterSaleInput } from '@abarrotes/contracts';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';

export interface SalesHistoryFilters {
  branchId: number;
  from: string;
  to: string;
  query: string;
  status: string;
}

@Injectable()
export class SalesRepository {
  constructor(private readonly db: PrismaService) {}

  async context(branchId: number, userId: number) {
    const [methods, series, shifts, warehouses, priceLists] = await Promise.all([
      this.db
        .$queryRaw`SELECT id,codigo AS code,nombre AS name,tipo AS type,requiere_referencia AS "requiresReference" FROM maestros.metodo_pago WHERE activo ORDER BY nombre`,
      this.db.$queryRaw(
        Prisma.sql`SELECT tipo_comprobante_codigo AS "voucherType",serie AS series FROM configuracion.serie_comprobante WHERE sucursal_id=${branchId} AND activo ORDER BY tipo_comprobante_codigo,serie`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT tc.id,c.id AS "cashRegisterId",c.nombre AS "cashRegister",tc.fecha_apertura AS "openedAt" FROM ventas.turno_caja tc JOIN ventas.caja c ON c.id=tc.caja_id WHERE c.sucursal_id=${branchId} AND tc.usuario_apertura_id=${userId} AND tc.estado='ABIERTO'`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT id,codigo AS code,nombre AS name FROM inventario.almacen WHERE sucursal_id=${branchId} AND activo ORDER BY nombre`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT id,codigo AS code,nombre AS name,es_predeterminada AS "isDefault" FROM maestros.lista_precio WHERE sucursal_id=${branchId} AND activo ORDER BY es_predeterminada DESC,nombre`,
      ),
    ]);
    return { methods, series, shifts, warehouses, priceLists };
  }

  history(filters: SalesHistoryFilters) {
    const { branchId, from, to, query, status } = filters;
    return this.db.$queryRaw(Prisma.sql`
      SELECT v.uuid::text AS id,v.fecha_emision AS "issuedAt",v.estado AS status,
        c.tipo_comprobante_codigo AS "voucherType",c.serie,c.numero,
        COALESCE(c.cliente_nombre,'CLIENTE VARIOS') AS customer,
        u.nombre AS cashier,v.importe_total AS total,v.saldo_pendiente AS balance,
        COALESCE(pg.paid,0) AS paid
      FROM ventas.venta v
      LEFT JOIN ventas.comprobante c ON c.venta_id=v.id
      JOIN seguridad.usuario u ON u.id=v.usuario_id
      LEFT JOIN LATERAL (SELECT sum(p.importe) AS paid FROM ventas.pago p WHERE p.venta_id=v.id AND p.estado='REGISTRADO') pg ON true
      WHERE v.sucursal_id=${branchId}
        AND (${from}='' OR v.fecha_emision >= ${from}::date)
        AND (${to}='' OR v.fecha_emision < (${to}::date + interval '1 day'))
        AND (${status}='' OR v.estado=${status})
        AND (${query}='' OR c.serie||'-'||c.numero::text ILIKE ${`%${query}%`} OR c.cliente_nombre ILIKE ${`%${query}%`})
      ORDER BY v.fecha_emision DESC LIMIT 500
    `);
  }

  async detail(uuid: string) {
    const headers = await this.db.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT v.id AS "internalId",v.uuid::text AS id,v.fecha_emision AS "issuedAt",v.estado AS status,
        v.subtotal_gravado AS "taxableAmount",v.subtotal_exonerado AS "exemptAmount",v.subtotal_inafecto AS "unaffectedAmount",
        v.descuento_total AS discount,v.igv_total AS tax,v.importe_total AS total,v.saldo_pendiente AS balance,v.observacion AS observation,
        c.tipo_comprobante_codigo AS "voucherType",c.serie,c.numero,c.cliente_tipo_documento AS "customerDocumentType",
        c.cliente_numero_documento AS "customerDocumentNumber",c.cliente_nombre AS customer,c.cliente_direccion AS "customerAddress",
        u.nombre AS cashier,a.nombre AS warehouse,cj.nombre AS "cashRegister"
      FROM ventas.venta v LEFT JOIN ventas.comprobante c ON c.venta_id=v.id
      JOIN seguridad.usuario u ON u.id=v.usuario_id JOIN inventario.almacen a ON a.id=v.almacen_id
      LEFT JOIN ventas.turno_caja tc ON tc.id=v.turno_caja_id LEFT JOIN ventas.caja cj ON cj.id=tc.caja_id
      WHERE v.uuid=${uuid}::uuid
    `);
    const header = headers[0];
    if (!header) return null;
    const internalId = Number(header.internalId);
    const [items, payments, returns] = await Promise.all([
      this.db.$queryRaw(
        Prisma.sql`SELECT vd.id,p.sku,vd.descripcion AS description,vd.cantidad AS quantity,COALESCE(ret.returned,0) AS returned,vd.precio_unitario AS "unitPrice",vd.descuento AS discount,vd.valor_venta AS "saleValue",vd.igv AS tax,vd.importe_total AS total,um.simbolo AS unit,COALESCE(lots.allocations,'[]') AS lots FROM ventas.venta_detalle vd JOIN maestros.producto p ON p.id=vd.producto_id JOIN maestros.unidad_medida um ON um.codigo=p.unidad_medida_codigo LEFT JOIN LATERAL(SELECT sum(dd.cantidad) AS returned FROM ventas.devolucion_detalle dd WHERE dd.venta_detalle_id=vd.id) ret ON true LEFT JOIN LATERAL(SELECT jsonb_agg(jsonb_build_object('lotNumber',l.numero_lote,'expirationDate',l.fecha_vencimiento,'quantity',vl.cantidad) ORDER BY l.fecha_vencimiento NULLS LAST) AS allocations FROM ventas.venta_detalle_lote vl JOIN inventario.lote l ON l.id=vl.lote_id WHERE vl.venta_detalle_id=vd.id) lots ON true WHERE vd.venta_id=${internalId} ORDER BY vd.id`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT pg.id,mp.nombre AS method,pg.importe AS amount,pg.referencia AS reference,pg.fecha AS date,pg.estado AS status FROM ventas.pago pg JOIN maestros.metodo_pago mp ON mp.id=pg.metodo_pago_id WHERE pg.venta_id=${internalId} ORDER BY pg.id`,
      ),
      this.returns(internalId),
    ]);
    delete header.internalId;
    return { ...header, items, payments, returns };
  }

  async internalId(uuid: string) {
    const rows = await this.db.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT id FROM ventas.venta WHERE uuid=${uuid}::uuid`,
    );
    return rows[0] ? Number(rows[0].id) : null;
  }

  registerReturn(
    id: number,
    input: {
      reason: string;
      series: string;
      items: Array<{ saleDetailId: number; quantity: number }>;
      refunds: Array<{ paymentMethodId: number; cashShiftId: number; amount: number; reference?: string }>;
    },
    userId: number,
    requestId: string,
  ) {
    const details = input.items.map((x) => ({ venta_detalle_id: x.saleDetailId, cantidad: x.quantity }));
    const refunds = input.refunds.map((x) => ({
      metodo_pago_id: x.paymentMethodId,
      turno_caja_id: x.cashShiftId,
      importe: x.amount,
      referencia: x.reference,
    }));
    return this.db.$queryRaw(
      Prisma.sql`SELECT * FROM ventas.sp_registrar_devolucion(${id}::bigint,${JSON.stringify(details)}::jsonb,${input.reason},${input.series},${JSON.stringify(refunds)}::jsonb,${userId}::bigint,${requestId}::uuid)`,
    );
  }

  returns(id: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT d.uuid::text AS id,d.fecha AS date,d.motivo AS reason,d.importe_total AS total,c.serie,c.numero FROM ventas.devolucion d LEFT JOIN ventas.comprobante c ON c.id=d.comprobante_id WHERE d.venta_id=${id} ORDER BY d.fecha DESC`,
    );
  }

  cancel(id: number, reason: string, userId: number, requestId: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT ventas.sp_anular_venta(${id}::bigint,${reason},${userId}::bigint,${requestId}::uuid)`,
    );
  }

  register(input: RegisterSaleInput, userId: number, requestId: string) {
    const header = {
      sucursal_id: input.branchId,
      almacen_id: input.warehouseId,
      turno_caja_id: input.cashShiftId,
      cliente_id: input.customerId ?? null,
      tipo_comprobante: input.voucherType,
      serie: input.series,
    };
    const details = input.items.map((x) => ({
      producto_id: x.productId,
      presentacion_id: x.presentationId ?? null,
      cantidad: x.quantity,
      factor_conversion: x.conversionFactor,
      precio_unitario: x.unitPrice,
      descuento: x.discount,
    }));
    const payments = input.payments.map((x) => ({
      metodo_pago_id: x.paymentMethodId,
      importe: x.amount,
      referencia: x.reference,
      entidad_financiera: x.financialInstitution,
      ultimos_4_digitos: x.lastFourDigits,
    }));
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT set_config('app.price_list_id',${input.priceListId ? String(input.priceListId) : ''},true)`,
      );
      return tx.$queryRaw<Array<{ venta_uuid: string; comprobante_numero: string }>>(
        Prisma.sql`SELECT * FROM ventas.sp_registrar_venta(${JSON.stringify(header)}::jsonb,${JSON.stringify(details)}::jsonb,${JSON.stringify(payments)}::jsonb,${userId}::bigint,${requestId}::uuid)`,
      );
    });
  }
}
