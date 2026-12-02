import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
import type { SaveSupplierInput } from '../dto/supplier.schemas';
@Injectable()
export class SupplierRepository {
  constructor(private readonly db: PrismaService) {}
  async list(search: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT pr.id,pr.codigo,p.numero_documento AS "numeroDocumento",p.razon_social AS "razonSocial",p.nombre_comercial AS "nombreComercial",p.direccion,p.ubigeo,p.telefono,p.email::text,pr.contacto,pr.telefono_contacto AS "telefonoContacto",pr.dias_credito AS "diasCredito",pr.activo FROM maestros.proveedor pr JOIN maestros.persona p ON p.id=pr.persona_id WHERE (${search}='' OR p.razon_social ILIKE ${`%${search}%`} OR p.numero_documento=${search} OR pr.codigo ILIKE ${`%${search}%`}) ORDER BY p.razon_social`,
    );
  }
  async save(input: SaveSupplierInput, userId: number, requestId: string) {
    const data = {
      id: input.id,
      codigo: input.codigo,
      tipo_documento_codigo: input.tipoDocumentoCodigo,
      numero_documento: input.numeroDocumento,
      razon_social: input.razonSocial,
      nombre_comercial: input.nombreComercial,
      direccion: input.direccion,
      ubigeo: input.ubigeo,
      telefono: input.telefono,
      email: input.email,
      contacto: input.contacto,
      telefono_contacto: input.telefonoContacto,
      dias_credito: input.diasCredito,
      activo: input.activo,
    };
    const rows = await this.db.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT maestros.sp_guardar_proveedor(${JSON.stringify(data)}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
    );
    return Number(rows[0].id);
  }
}
