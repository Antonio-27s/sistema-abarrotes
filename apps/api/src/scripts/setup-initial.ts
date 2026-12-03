import { Prisma, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';

async function main() {
  const [ruc, razonSocial, username, email, password] = process.argv.slice(2);
  if (!ruc || !razonSocial || !username || !email || !password)
    throw new Error('Uso: setup:initial <RUC> <razón-social> <usuario> <email> <contraseña>');
  if (!/^\d{11}$/.test(ruc)) throw new Error('El RUC debe contener 11 dígitos');
  if (password.length < 12) throw new Error('La contraseña debe tener al menos 12 caracteres');
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.$queryRaw<
      Array<{ count: bigint }>
    >`SELECT count(*) AS count FROM configuracion.empresa`;
    if (Number(existing[0].count) > 0) throw new Error('La configuración inicial ya fue realizada');
    const company = {
      codigo: 'EMPRESA',
      ruc,
      razon_social: razonSocial,
      nombre_comercial: razonSocial,
      porcentaje_igv: 18,
      precios_incluyen_igv: true,
    };
    const companies = await prisma.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT configuracion.sp_guardar_empresa(${JSON.stringify(company)}::jsonb,NULL,${randomUUID()}::uuid) AS id`,
    );
    const branch = {
      empresa_id: Number(companies[0].id),
      codigo: 'PRINCIPAL',
      nombre: 'Sucursal principal',
      es_principal: true,
    };
    const branches = await prisma.$queryRaw<Array<{ id: bigint }>>(
      Prisma.sql`SELECT configuracion.sp_guardar_sucursal(${JSON.stringify(branch)}::jsonb,NULL,${randomUUID()}::uuid) AS id`,
    );
    const roles = await prisma.$queryRaw<
      Array<{ id: bigint }>
    >`SELECT id FROM seguridad.rol WHERE codigo='ADMIN'`;
    if (!roles[0]) throw new Error('No existe el rol ADMIN');
    const hash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
    const user = {
      username,
      email,
      nombre: 'Administrador',
      rol_id: Number(roles[0].id),
      sucursal_id: Number(branches[0].id),
    };
    await prisma.$queryRaw(
      Prisma.sql`SELECT seguridad.sp_crear_usuario(${JSON.stringify(user)}::jsonb,${hash},NULL,${randomUUID()}::uuid)`,
    );
    console.log(
      JSON.stringify(
        { empresaId: Number(companies[0].id), sucursalId: Number(branches[0].id), usuario: username },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : error);
  process.exit(1);
});
