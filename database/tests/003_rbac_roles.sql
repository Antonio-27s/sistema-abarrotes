BEGIN;

DO $$
DECLARE
  faltantes text;
BEGIN
  SELECT string_agg(codigo, ', ')
  INTO faltantes
  FROM (VALUES ('ADMIN'), ('ALMACENERO'), ('VENDEDOR')) AS esperado(codigo)
  WHERE NOT EXISTS (
    SELECT 1 FROM seguridad.rol r WHERE r.codigo = esperado.codigo AND r.activo
  );

  IF faltantes IS NOT NULL THEN
    RAISE EXCEPTION 'Faltan roles RBAC activos: %', faltantes;
  END IF;

  IF EXISTS (SELECT 1 FROM seguridad.rol WHERE codigo = 'CAJERO') THEN
    RAISE EXCEPTION 'El rol heredado CAJERO debe migrarse a VENDEDOR';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM seguridad.rol r
    JOIN seguridad.rol_permiso rp ON rp.rol_id = r.id
    JOIN seguridad.permiso p ON p.id = rp.permiso_id
    WHERE r.codigo = 'VENDEDOR' AND p.codigo = 'VENTAS.CREAR'
  ) THEN
    RAISE EXCEPTION 'El rol VENDEDOR no tiene el permiso base VENTAS.CREAR';
  END IF;
END $$;

ROLLBACK;
