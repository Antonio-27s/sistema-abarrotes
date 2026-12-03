import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import type { AuthenticatedUser } from './auth.types';
export interface AuthUserRow extends AuthenticatedUser {
  password_hash: string;
  bloqueado_hasta: Date | null;
}
export interface AuthSessionRow {
  usuario_id: bigint;
  uuid: string;
  username: string;
  nombre: string;
}
export interface BranchAccessRow {
  branchId: bigint;
  roles: string[];
  permissions: string[];
}
@Injectable()
export class AuthRepository {
  constructor(private readonly db: PrismaService) {}
  async findUser(identifier: string) {
    const rows = await this.db.$queryRaw<AuthUserRow[]>(
      Prisma.sql`SELECT id,uuid::text,username::text,nombre AS name,password_hash,bloqueado_hasta FROM seguridad.usuario WHERE activo AND (username=${identifier} OR email=${identifier}) LIMIT 1`,
    );
    return rows[0];
  }
  registerFailure(id: number) {
    return this.db
      .$executeRaw`UPDATE seguridad.usuario SET intentos_fallidos=intentos_fallidos+1,bloqueado_hasta=CASE WHEN intentos_fallidos+1>=5 THEN clock_timestamp()+interval '15 minutes' ELSE bloqueado_hasta END WHERE id=${id}`;
  }
  registerSuccess(id: number) {
    return this.db
      .$executeRaw`UPDATE seguridad.usuario SET intentos_fallidos=0,bloqueado_hasta=NULL,ultimo_acceso=clock_timestamp() WHERE id=${id}`;
  }
  async findSession(hash: string) {
    const rows = await this.db.$queryRaw<AuthSessionRow[]>(
      Prisma.sql`SELECT s.usuario_id,u.uuid::text,u.username::text,u.nombre FROM seguridad.sesion s JOIN seguridad.usuario u ON u.id=s.usuario_id WHERE s.token_hash=${hash} AND s.revocado_en IS NULL AND s.expira_en>clock_timestamp() AND u.activo FOR UPDATE OF s`,
    );
    return rows[0];
  }
  revoke(hash: string) {
    return this.db
      .$executeRaw`UPDATE seguridad.sesion SET revocado_en=clock_timestamp() WHERE token_hash=${hash} AND revocado_en IS NULL`;
  }
  createSession(userId: number, hash: string, ip: string | null, userAgent: string | null, days: number) {
    return this.db.$executeRaw(
      Prisma.sql`INSERT INTO seguridad.sesion(usuario_id,token_hash,ip,user_agent,expira_en) VALUES(${userId},${hash},${ip}::inet,${userAgent},clock_timestamp()+(${days} || ' days')::interval)`,
    );
  }
  async profile(userId: number) {
    const rows = await this.db.$queryRaw<Array<AuthenticatedUser & { roles: string[]; branches: unknown[] }>>(
      Prisma.sql`SELECT u.id,u.uuid::text,u.username::text,u.nombre AS name,COALESCE(array_agg(DISTINCT r.codigo) FILTER(WHERE r.codigo IS NOT NULL AND r.activo),'{}') AS roles,COALESCE(jsonb_agg(DISTINCT jsonb_build_object('id',s.id,'code',s.codigo,'name',s.nombre)) FILTER(WHERE s.id IS NOT NULL),'[]') AS branches FROM seguridad.usuario u LEFT JOIN seguridad.usuario_rol ur ON ur.usuario_id=u.id LEFT JOIN seguridad.rol r ON r.id=ur.rol_id AND r.activo LEFT JOIN configuracion.sucursal s ON s.id=ur.sucursal_id AND s.activo AND r.id IS NOT NULL WHERE u.id=${userId}::bigint AND u.activo GROUP BY u.id`,
    );
    return rows[0];
  }
  async branchAccess(userId: number) {
    const rows = await this.db.$queryRaw<BranchAccessRow[]>(Prisma.sql`
      SELECT ur.sucursal_id AS "branchId",
        COALESCE(array_agg(DISTINCT r.codigo) FILTER (WHERE r.activo), '{}') AS roles,
        COALESCE(array_agg(DISTINCT p.codigo) FILTER (WHERE r.activo AND p.codigo IS NOT NULL), '{}') AS permissions
      FROM seguridad.usuario_rol ur
      JOIN seguridad.rol r ON r.id=ur.rol_id
      LEFT JOIN seguridad.rol_permiso rp ON rp.rol_id=r.id AND r.activo
      LEFT JOIN seguridad.permiso p ON p.id=rp.permiso_id
      WHERE ur.usuario_id=${userId}::bigint
      GROUP BY ur.sucursal_id
    `);
    return rows.map((row) => ({
      branchId: Number(row.branchId),
      roles: row.roles ?? [],
      permissions: row.permissions ?? [],
    }));
  }
}
