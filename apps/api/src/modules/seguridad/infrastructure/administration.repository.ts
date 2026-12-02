import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
@Injectable()
export class AdministrationRepository {
  constructor(private readonly db: PrismaService) {}
  users(branch: number) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT u.uuid::text AS id,u.username::text,u.email::text,u.nombre,u.activo,u.ultimo_acceso AS "ultimoAcceso",COALESCE(jsonb_agg(DISTINCT jsonb_build_object('id',r.id,'codigo',r.codigo,'nombre',r.nombre)) FILTER(WHERE r.id IS NOT NULL),'[]') AS roles FROM seguridad.usuario u LEFT JOIN seguridad.usuario_rol ur ON ur.usuario_id=u.id AND ur.sucursal_id=${branch} LEFT JOIN seguridad.rol r ON r.id=ur.rol_id GROUP BY u.id ORDER BY u.nombre`,
    );
  }
  roles() {
    return this.db
      .$queryRaw`SELECT r.id,r.codigo,r.nombre,r.activo,COALESCE(jsonb_agg(jsonb_build_object('id',p.id,'codigo',p.codigo,'descripcion',p.descripcion)) FILTER(WHERE p.id IS NOT NULL),'[]') AS permisos FROM seguridad.rol r LEFT JOIN seguridad.rol_permiso rp ON rp.rol_id=r.id LEFT JOIN seguridad.permiso p ON p.id=rp.permiso_id GROUP BY r.id ORDER BY r.nombre`;
  }
  permissions() {
    return this.db
      .$queryRaw`SELECT id,codigo,modulo,accion,descripcion FROM seguridad.permiso ORDER BY modulo,codigo`;
  }
  async internalUserId(uuid: string) {
    const r = await this.db.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT id FROM seguridad.usuario WHERE uuid=${uuid}::uuid`,
    );
    return r[0] ? Number(r[0].id) : null;
  }
  createUser(data: string, hash: string, current: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT seguridad.sp_crear_usuario(${data}::jsonb,${hash},${current}::bigint,${request}::uuid) AS id`,
    );
  }
  changeStatus(id: number, active: boolean, current: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT seguridad.sp_cambiar_estado_usuario(${id}::bigint,${active},${current}::bigint,${request}::uuid)`,
    );
  }
  assignRole(id: number, role: number, branch: number, assign: boolean, current: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT seguridad.sp_asignar_rol(${id}::bigint,${role}::bigint,${branch}::bigint,${assign},${current}::bigint,${request}::uuid)`,
    );
  }
  saveRole(data: string, current: number, request: string) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT seguridad.sp_guardar_rol(${data}::jsonb,${current}::bigint,${request}::uuid) AS id`,
    );
  }
}
