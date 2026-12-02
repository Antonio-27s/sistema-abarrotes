import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
@Injectable()
export class CashRepository {
  constructor(private readonly db: PrismaService) {}
  registers(branch: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT c.id,c.codigo AS code,c.nombre AS name,c.activo AS active,tc.id AS "openShiftId",tc.fecha_apertura AS "openedAt",tc.monto_apertura AS "openingAmount" FROM ventas.caja c LEFT JOIN ventas.turno_caja tc ON tc.caja_id=c.id AND tc.estado='ABIERTO' WHERE c.sucursal_id=${branch} ORDER BY c.nombre`,
    );
  }
  openShift(data: { cashRegisterId: number; openingAmount: number }, user: number, request: string) {
    return this.db.$queryRaw<Array<{ shift_uuid: string }>>(
      Prisma.sql`SELECT ventas.sp_abrir_caja(${data.cashRegisterId}::bigint,${user}::bigint,${data.openingAmount}::numeric,${request}::uuid) AS shift_uuid`,
    );
  }
  saveRegister(data: object, user: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT ventas.sp_guardar_caja(${JSON.stringify(data)}::jsonb,${user}::bigint,${request}::uuid) AS id`,
    );
  }
  movement(shift: number, type: string, concept: string, amount: number, user: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT ventas.sp_registrar_movimiento_caja(${shift}::bigint,${type},${concept},${amount}::numeric,${user}::bigint,${request}::uuid) AS id`,
    );
  }
  close(shift: number, counted: number, user: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT * FROM ventas.sp_cerrar_caja(${shift}::bigint,${user}::bigint,${counted}::numeric,${request}::uuid)`,
    );
  }
  summary(shift: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT tc.id,tc.fecha_apertura AS "openedAt",tc.monto_apertura AS "openingAmount",COALESCE(sum(CASE WHEN mc.tipo='INGRESO' THEN mc.importe ELSE 0 END),0) AS income,COALESCE(sum(CASE WHEN mc.tipo='EGRESO' THEN mc.importe ELSE 0 END),0) AS expense,tc.monto_apertura+COALESCE(sum(CASE WHEN mc.tipo='INGRESO' THEN mc.importe ELSE -mc.importe END),0) AS expected FROM ventas.turno_caja tc LEFT JOIN ventas.movimiento_caja mc ON mc.turno_caja_id=tc.id WHERE tc.id=${shift} GROUP BY tc.id`,
    );
  }
  movements(shift: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT mc.id,mc.fecha,mc.tipo AS type,mc.concepto AS concept,mc.importe AS amount,u.nombre AS user FROM ventas.movimiento_caja mc JOIN seguridad.usuario u ON u.id=mc.usuario_id WHERE mc.turno_caja_id=${shift} ORDER BY mc.fecha DESC,mc.id DESC`,
    );
  }
}
