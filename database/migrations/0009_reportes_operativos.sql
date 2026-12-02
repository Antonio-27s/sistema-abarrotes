BEGIN;
CREATE INDEX IF NOT EXISTS ix_venta_estado_fecha ON ventas.venta(estado,fecha_emision DESC);
CREATE INDEX IF NOT EXISTS ix_compra_sucursal_fecha ON compras.compra(sucursal_id,fecha_emision DESC);
CREATE INDEX IF NOT EXISTS ix_producto_categoria_activo ON maestros.producto(categoria_id,activo);
CREATE INDEX IF NOT EXISTS ix_lote_vencimiento ON inventario.lote(fecha_vencimiento) WHERE activo;

CREATE OR REPLACE VIEW reportes.v_alertas_stock AS
SELECT a.sucursal_id,a.id AS almacen_id,a.nombre AS almacen,p.id AS producto_id,p.sku,p.nombre AS producto,
 e.stock_actual,e.stock_reservado,e.stock_actual-e.stock_reservado AS stock_disponible,p.stock_minimo,e.costo_promedio,
 round(e.stock_actual*e.costo_promedio,2) AS valor_stock
FROM inventario.existencia e JOIN inventario.almacen a ON a.id=e.almacen_id JOIN maestros.producto p ON p.id=e.producto_id
WHERE p.activo AND p.controla_stock AND e.stock_actual<=p.stock_minimo;
COMMIT;
