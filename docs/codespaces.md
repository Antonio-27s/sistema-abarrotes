# Desarrollo con GitHub Codespaces

## Primera apertura

Si el Codespace fue creado antes de añadir `.devcontainer`, actualiza la rama y selecciona **Codespaces: Rebuild Container** desde la paleta de comandos.

La reconstrucción instala Node.js 20, pnpm 9.15.4, Docker Compose, dependencias, Prisma Client y extensiones recomendadas. En cada inicio se levantan PostgreSQL y Redis.

## Iniciar la aplicación

```bash
pnpm dev
```

Abre el puerto **3000 · Aplicación web** desde la pestaña **Ports**. El navegador consume `/api/v1` mediante el proxy de Next.js, por lo que no depende de `localhost` del equipo del usuario.

## Validación PostgreSQL aislada

```bash
pnpm db:test
```

Este comando crea PostgreSQL 16 temporal, aplica todas las migraciones y ejecuta `database/tests`.

## Crear configuración inicial

Usa un RUC válido:

```bash
pnpm --filter @abarrotes/api setup:initial -- \
  <RUC_VALIDO> "Mi Empresa SAC" admin admin@empresa.pe 'UnaClaveSegura123!'
```

Luego inicia sesión en la URL del puerto 3000.

## Comandos útiles

```bash
docker compose ps
docker compose logs -f postgres
pnpm --filter @abarrotes/api test -- --runInBand
pnpm --filter @abarrotes/api build
pnpm --filter @abarrotes/web build
```

## Reiniciar la base local

Esto elimina los datos del Codespace y vuelve a ejecutar las migraciones:

```bash
pnpm db:reset
```

## Secretos

Los valores de `.devcontainer/devcontainer.json` son únicamente para desarrollo temporal. Para servicios externos, usa **Settings → Secrets and variables → Codespaces** y nunca confirmes credenciales reales en Git.
