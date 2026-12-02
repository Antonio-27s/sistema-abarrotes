BEGIN;

CREATE INDEX IF NOT EXISTS ix_venta_sucursal_fecha ON ventas.venta(sucursal_id,fecha_emision DESC);
CREATE INDEX IF NOT EXISTS ix_comprobante_busqueda ON ventas.comprobante(serie,numero);
CREATE INDEX IF NOT EXISTS ix_pago_venta_estado ON ventas.pago(venta_id,estado);

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion)
VALUES('VENTAS.VER','VENTAS','VER','Consultar historial y detalle de ventas')
ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id)
SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p
WHERE r.codigo='ADMIN' AND p.codigo='VENTAS.VER' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id)
SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p
WHERE r.codigo='CAJERO' AND p.codigo='VENTAS.VER' ON CONFLICT DO NOTHING;

COMMIT;
