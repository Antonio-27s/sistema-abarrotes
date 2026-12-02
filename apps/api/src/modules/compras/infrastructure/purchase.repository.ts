import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { RegisterPurchaseInput } from '../dto/purchase.schemas';
@Injectable()
export class PurchaseRepository {
  constructor(private readonly db: PrismaService) {}
  async list(branchId: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT c.id,c.uuid::text,c.fecha_emision AS "issueDate",c.tipo_comprobante AS "voucherType",c.serie,c.numero,p.razon_social AS supplier,c.importe_total AS total,c.saldo_pendiente AS balance,c.estado AS status,a.nombre AS warehouse FROM compras.compra c JOIN maestros.proveedor pr ON pr.id=c.proveedor_id JOIN maestros.persona p ON p.id=pr.persona_id JOIN inventario.almacen a ON a.id=c.almacen_id WHERE c.sucursal_id=${branchId} ORDER BY c.fecha_registro DESC LIMIT 200`,
    );
  }
  async register(input: RegisterPurchaseInput, userId: number, requestId: string) {
    const header = {
      sucursal_id: input.branchId,
      almacen_id: input.warehouseId,
      proveedor_id: input.supplierId,
      tipo_comprobante: input.voucherType,
      serie: input.series,
      numero: input.number,
      fecha_emision: input.issueDate,
    };
    const details = input.details.map((x) => ({
      producto_id: x.productId,
      cantidad: x.quantity,
      costo_unitario: x.unitCost,
      descuento: x.discount,
      numero_lote: x.lotNumber,
      fecha_fabricacion: x.manufactureDate,
      fecha_vencimiento: x.expirationDate,
    }));
    const payments = input.payments.map((x) => ({
      metodo_pago_id: x.paymentMethodId,
      importe: x.amount,
      referencia: x.reference,
    }));
    return this.db.$queryRaw<
      Array<{ compra_uuid: string; importe_total: unknown; saldo_pendiente: unknown }>
    >(
      Prisma.sql`SELECT * FROM compras.sp_registrar_compra(${JSON.stringify(header)}::jsonb,${JSON.stringify(details)}::jsonb,${JSON.stringify(payments)}::jsonb,${userId}::bigint,${requestId}::uuid)`,
    );
  }
  async cancel(id: number, reason: string, userId: number, requestId: string) {
    await this.db.$queryRaw(
      Prisma.sql`SELECT compras.sp_anular_compra(${id}::bigint,${reason},${userId}::bigint,${requestId}::uuid)`,
    );
  }
  async paymentMethods() {
    return this.db
      .$queryRaw`SELECT id,codigo,nombre,tipo,requiere_referencia AS "requiresReference" FROM maestros.metodo_pago WHERE activo ORDER BY nombre`;
  }
}
