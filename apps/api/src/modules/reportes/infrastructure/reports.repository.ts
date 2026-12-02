import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { ReportQuery } from '../dto/reports.schemas';
@Injectable()
export class ReportsRepository {
  constructor(private readonly db: PrismaService) {}
  private range(q: ReportQuery) {
    return { from: q.from, to: q.to };
  }
  async dashboard(q: ReportQuery) {
    const { from, to } = this.range(q);
    const [summary, daily, topProducts, payments, stock, cash, purchases] = await Promise.all([
      this.db.$queryRaw(
        Prisma.sql`SELECT count(*) FILTER(WHERE estado<>'ANULADA') AS sales,COALESCE(sum(importe_total) FILTER(WHERE estado<>'ANULADA'),0) AS revenue,COALESCE(sum(igv_total) FILTER(WHERE estado<>'ANULADA'),0) AS tax,COALESCE(sum(descuento_total) FILTER(WHERE estado<>'ANULADA'),0) AS discounts FROM ventas.venta WHERE sucursal_id=${q.branchId} AND (${from}='' OR fecha_emision>=${from}::date) AND (${to}='' OR fecha_emision<${to}::date+interval '1 day')`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT (fecha_emision AT TIME ZONE 'America/Lima')::date AS date,count(*) AS sales,sum(importe_total) AS total FROM ventas.venta WHERE sucursal_id=${q.branchId} AND estado<>'ANULADA' AND (${from}='' OR fecha_emision>=${from}::date) AND (${to}='' OR fecha_emision<${to}::date+interval '1 day') GROUP BY 1 ORDER BY 1`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT p.sku,p.nombre AS product,sum(vd.cantidad) AS quantity,sum(vd.importe_total) AS total,sum((vd.precio_unitario-vd.costo_unitario)*vd.cantidad) AS margin FROM ventas.venta_detalle vd JOIN ventas.venta v ON v.id=vd.venta_id JOIN maestros.producto p ON p.id=vd.producto_id WHERE v.sucursal_id=${q.branchId} AND v.estado<>'ANULADA' AND (${from}='' OR v.fecha_emision>=${from}::date) AND (${to}='' OR v.fecha_emision<${to}::date+interval '1 day') GROUP BY p.id ORDER BY total DESC LIMIT 10`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT mp.nombre AS method,sum(pg.importe) AS total,count(*) AS operations FROM ventas.pago pg JOIN ventas.venta v ON v.id=pg.venta_id JOIN maestros.metodo_pago mp ON mp.id=pg.metodo_pago_id WHERE v.sucursal_id=${q.branchId} AND v.estado<>'ANULADA' AND pg.estado='REGISTRADO' AND (${from}='' OR pg.fecha>=${from}::date) AND (${to}='' OR pg.fecha<${to}::date+interval '1 day') GROUP BY mp.id ORDER BY total DESC`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT almacen,sku,producto AS product,stock_actual AS stock,stock_minimo AS minimum,valor_stock AS value FROM reportes.v_alertas_stock WHERE sucursal_id=${q.branchId} ORDER BY stock_actual-stock_minimo LIMIT 20`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT c.nombre AS register,tc.fecha_cierre AS "closedAt",tc.monto_esperado AS expected,tc.monto_contado AS counted,tc.diferencia AS difference,u.nombre AS cashier FROM ventas.turno_caja tc JOIN ventas.caja c ON c.id=tc.caja_id JOIN seguridad.usuario u ON u.id=tc.usuario_apertura_id WHERE c.sucursal_id=${q.branchId} AND tc.estado='CERRADO' AND (${from}='' OR tc.fecha_cierre>=${from}::date) AND (${to}='' OR tc.fecha_cierre<${to}::date+interval '1 day') ORDER BY tc.fecha_cierre DESC LIMIT 20`,
      ),
      this.db.$queryRaw(
        Prisma.sql`SELECT count(*) FILTER(WHERE estado='REGISTRADA') AS purchases,COALESCE(sum(importe_total) FILTER(WHERE estado='REGISTRADA'),0) AS total,COALESCE(sum(saldo_pendiente) FILTER(WHERE estado='REGISTRADA'),0) AS payable FROM compras.compra WHERE sucursal_id=${q.branchId} AND (${from}='' OR fecha_emision>=${from}::date) AND (${to}='' OR fecha_emision<=${to}::date)`,
      ),
    ]);
    return {
      summary: (summary as unknown[])[0],
      daily,
      topProducts,
      payments,
      stockAlerts: stock,
      cashClosings: cash,
      purchases: (purchases as unknown[])[0],
    };
  }
}
