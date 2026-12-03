-- Consolida los tres roles operativos: Administrador, Almacenero y Vendedor.
-- Las instalaciones anteriores usaban el código CAJERO para el vendedor.
BEGIN;

INSERT INTO seguridad.rol(codigo, nombre)
VALUES ('VENDEDOR', 'Vendedor')
ON CONFLICT (codigo) DO UPDATE SET nombre = EXCLUDED.nombre, activo = true;

-- Conserva cualquier ajuste de permisos hecho sobre el rol anterior.
INSERT INTO seguridad.rol_permiso(rol_id, permiso_id)
SELECT nuevo.id, rp.permiso_id
FROM seguridad.rol anterior
JOIN seguridad.rol_permiso rp ON rp.rol_id = anterior.id
JOIN seguridad.rol nuevo ON nuevo.codigo = 'VENDEDOR'
WHERE anterior.codigo = 'CAJERO'
ON CONFLICT DO NOTHING;

-- Permisos base del vendedor en instalaciones nuevas y existentes.
INSERT INTO seguridad.rol_permiso(rol_id, permiso_id)
SELECT r.id, p.id
FROM seguridad.rol r
JOIN seguridad.permiso p ON p.codigo IN (
  'VENTAS.CREAR', 'VENTAS.VER', 'VENTAS.DEVOLVER',
  'CAJA.VER', 'CAJA.ABRIR', 'CAJA.CERRAR', 'CAJA.MOVIMIENTO',
  'CLIENTES.VER', 'CLIENTES.CREAR',
  'PRODUCTOS.VER', 'INVENTARIO.VER', 'PRECIOS.VER'
)
WHERE r.codigo = 'VENDEDOR'
ON CONFLICT DO NOTHING;

-- Traslada las asignaciones por sucursal al nuevo código.
INSERT INTO seguridad.usuario_rol(usuario_id, rol_id, sucursal_id)
SELECT ur.usuario_id, nuevo.id, ur.sucursal_id
FROM seguridad.usuario_rol ur
JOIN seguridad.rol anterior ON anterior.id = ur.rol_id AND anterior.codigo = 'CAJERO'
JOIN seguridad.rol nuevo ON nuevo.codigo = 'VENDEDOR'
ON CONFLICT DO NOTHING;

DELETE FROM seguridad.rol WHERE codigo = 'CAJERO';

COMMIT;
