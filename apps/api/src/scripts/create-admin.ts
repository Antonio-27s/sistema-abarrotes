import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

async function main() {
  const [username, email, password, branchText] = process.argv.slice(2);
  const branchId = Number(branchText);
  if (!username || !email || !password || !Number.isInteger(branchId))
    throw new Error('Uso: create-admin <usuario> <email> <contraseña> <sucursalId>');
  if (password.length < 12) throw new Error('La contraseña debe tener al menos 12 caracteres');
  const prisma = new PrismaClient();
  try {
    const hash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
    const users = await prisma.$queryRaw<
      Array<{ id: bigint }>
    >`INSERT INTO seguridad.usuario(username,email,password_hash,nombre) VALUES(${username},${email},${hash},'Administrador') RETURNING id`;
    await prisma.$executeRaw`INSERT INTO seguridad.usuario_rol(usuario_id,rol_id,sucursal_id) SELECT ${users[0].id},id,${branchId} FROM seguridad.rol WHERE codigo='ADMIN'`;
    console.log(`Administrador creado: ${username}`);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
