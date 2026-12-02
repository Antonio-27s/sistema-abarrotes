import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
@Injectable()
export class CustomersRepository {
  constructor(private readonly db: PrismaService) {}
  search(q: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT c.id,c.codigo AS code,p.tipo_documento_codigo AS "documentType",p.numero_documento AS "documentNumber",COALESCE(p.razon_social,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno)) AS name,p.direccion AS address FROM maestros.cliente c JOIN maestros.persona p ON p.id=c.persona_id WHERE c.activo AND (${q}='' OR p.numero_documento=${q} OR p.razon_social ILIKE ${`%${q}%`} OR p.nombres ILIKE ${`%${q}%`}) ORDER BY name LIMIT 30`,
    );
  }
  async save(data: object, user: number, request: string) {
    const r = await this.db.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT maestros.sp_guardar_cliente(${JSON.stringify(data)}::jsonb,${user}::bigint,${request}::uuid) AS id`,
    );
    return Number(r[0].id);
  }
}
