BEGIN;

CREATE TABLE IF NOT EXISTS ventas.venta_detalle_lote(
  venta_detalle_id bigint NOT NULL REFERENCES ventas.venta_detalle(id),
  lote_id bigint NOT NULL REFERENCES inventario.lote(id),
  cantidad maestros.d_cantidad NOT NULL CHECK(cantidad>0),
  PRIMARY KEY(venta_detalle_id,lote_id)
);
CREATE TABLE IF NOT EXISTS ventas.devolucion_detalle_lote(
  devolucion_id bigint NOT NULL REFERENCES ventas.devolucion(id),
  venta_detalle_id bigint NOT NULL REFERENCES ventas.venta_detalle(id),
  lote_id bigint NOT NULL REFERENCES inventario.lote(id),
  cantidad maestros.d_cantidad NOT NULL CHECK(cantidad>0),
  PRIMARY KEY(devolucion_id,venta_detalle_id,lote_id)
);

DROP INDEX IF EXISTS inventario.uq_movimiento_idempotencia;
CREATE UNIQUE INDEX uq_movimiento_idempotencia ON inventario.movimiento(request_id,producto_id,almacen_id,naturaleza,COALESCE(detalle_id,0),COALESCE(lote_id,0));

CREATE OR REPLACE FUNCTION inventario.fn_registrar_movimiento(
 p_almacen_id bigint,p_producto_id bigint,p_lote_id bigint,p_tipo varchar,p_naturaleza char,p_cantidad numeric,p_costo numeric,
 p_origen_tipo varchar,p_origen_id bigint,p_detalle_id bigint,p_motivo text,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
 v_stock numeric;v_costo numeric;v_nuevo_stock numeric;v_nuevo_costo numeric;v_id bigint;v_primero bigint;v_controla_lote boolean;
 v_asignacion record;v_pendiente numeric;v_disponible numeric;v_tomar numeric;
BEGIN
 IF p_cantidad<=0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor que cero';END IF;
 SELECT controla_lote INTO v_controla_lote FROM maestros.producto WHERE id=p_producto_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Producto inexistente';END IF;

 -- Salida automática FEFO: puede dividir una venta entre varios lotes.
 IF v_controla_lote AND p_lote_id IS NULL AND p_naturaleza='S' AND p_tipo='VENTA' THEN
  FOR v_asignacion IN SELECT * FROM inventario.fn_lotes_fefo(p_almacen_id,p_producto_id,p_cantidad) LOOP
   v_id=inventario.fn_registrar_movimiento(p_almacen_id,p_producto_id,v_asignacion.lote_id,p_tipo,p_naturaleza,v_asignacion.cantidad,p_costo,p_origen_tipo,p_origen_id,p_detalle_id,p_motivo,p_usuario_id,p_request_id);
   v_primero=COALESCE(v_primero,v_id);
   INSERT INTO ventas.venta_detalle_lote(venta_detalle_id,lote_id,cantidad) VALUES(p_detalle_id,v_asignacion.lote_id,v_asignacion.cantidad)
   ON CONFLICT(venta_detalle_id,lote_id) DO UPDATE SET cantidad=ventas.venta_detalle_lote.cantidad+EXCLUDED.cantidad;
  END LOOP;
  RETURN v_primero;
 END IF;

 -- Una devolución vuelve exactamente a los lotes de la venta original.
 IF v_controla_lote AND p_lote_id IS NULL AND p_naturaleza='E' AND p_tipo='DEVOLUCION_VENTA' AND p_origen_tipo IN('DEVOLUCION','VENTA') THEN
  v_pendiente=p_cantidad;
  FOR v_asignacion IN
   SELECT vl.lote_id,vl.cantidad-COALESCE((SELECT sum(dl.cantidad) FROM ventas.devolucion_detalle_lote dl WHERE dl.venta_detalle_id=vl.venta_detalle_id AND dl.lote_id=vl.lote_id),0) AS disponible,l.fecha_vencimiento
   FROM ventas.venta_detalle_lote vl JOIN inventario.lote l ON l.id=vl.lote_id
   WHERE vl.venta_detalle_id=p_detalle_id ORDER BY l.fecha_vencimiento NULLS LAST,l.id
  LOOP
   EXIT WHEN v_pendiente<=0;v_disponible=greatest(v_asignacion.disponible,0);CONTINUE WHEN v_disponible<=0;v_tomar=least(v_pendiente,v_disponible);
   v_id=inventario.fn_registrar_movimiento(p_almacen_id,p_producto_id,v_asignacion.lote_id,p_tipo,p_naturaleza,v_tomar,p_costo,p_origen_tipo,p_origen_id,p_detalle_id,p_motivo,p_usuario_id,p_request_id);
   v_primero=COALESCE(v_primero,v_id);
   IF p_origen_tipo='DEVOLUCION' THEN
    INSERT INTO ventas.devolucion_detalle_lote(devolucion_id,venta_detalle_id,lote_id,cantidad) VALUES(p_origen_id,p_detalle_id,v_asignacion.lote_id,v_tomar)
    ON CONFLICT(devolucion_id,venta_detalle_id,lote_id) DO UPDATE SET cantidad=ventas.devolucion_detalle_lote.cantidad+EXCLUDED.cantidad;
   END IF;
   v_pendiente=v_pendiente-v_tomar;
  END LOOP;
  IF v_pendiente>0 THEN RAISE EXCEPTION 'No se pudo identificar el lote original para % unidades',v_pendiente;END IF;
  RETURN v_primero;
 END IF;

 IF v_controla_lote AND p_lote_id IS NULL THEN RAISE EXCEPTION 'El producto requiere un lote';END IF;
 INSERT INTO inventario.existencia(almacen_id,producto_id) VALUES(p_almacen_id,p_producto_id) ON CONFLICT DO NOTHING;
 SELECT stock_actual,costo_promedio INTO v_stock,v_costo FROM inventario.existencia WHERE almacen_id=p_almacen_id AND producto_id=p_producto_id FOR UPDATE;
 IF p_naturaleza='S' AND v_stock<p_cantidad THEN RAISE EXCEPTION 'Stock insuficiente. Producto %, disponible %, solicitado %',p_producto_id,v_stock,p_cantidad USING ERRCODE='P0001';END IF;
 IF p_naturaleza='E' THEN v_nuevo_stock=v_stock+p_cantidad;v_nuevo_costo=CASE WHEN v_nuevo_stock=0 THEN 0 ELSE round(((v_stock*v_costo)+(p_cantidad*p_costo))/v_nuevo_stock,6) END;
 ELSIF p_naturaleza='S' THEN v_nuevo_stock=v_stock-p_cantidad;v_nuevo_costo=v_costo;
 ELSE RAISE EXCEPTION 'Naturaleza inválida';END IF;
 UPDATE inventario.existencia SET stock_actual=v_nuevo_stock,costo_promedio=v_nuevo_costo,actualizado_en=clock_timestamp() WHERE almacen_id=p_almacen_id AND producto_id=p_producto_id;
 INSERT INTO inventario.movimiento(almacen_id,producto_id,lote_id,tipo_movimiento,naturaleza,cantidad,costo_unitario,saldo_cantidad,saldo_costo,origen_tipo,origen_id,detalle_id,motivo,usuario_id,request_id)
 VALUES(p_almacen_id,p_producto_id,p_lote_id,p_tipo,p_naturaleza,p_cantidad,p_costo,v_nuevo_stock,v_nuevo_costo,p_origen_tipo,p_origen_id,p_detalle_id,p_motivo,p_usuario_id,p_request_id) RETURNING id INTO v_id;
 RETURN v_id;
END $$;

CREATE OR REPLACE VIEW reportes.v_trazabilidad_venta_lote AS
SELECT v.uuid AS venta_uuid,c.serie,c.numero,vd.id AS venta_detalle_id,p.sku,p.nombre AS producto,l.numero_lote,l.fecha_vencimiento,vl.cantidad,v.fecha_emision
FROM ventas.venta_detalle_lote vl JOIN ventas.venta_detalle vd ON vd.id=vl.venta_detalle_id JOIN ventas.venta v ON v.id=vd.venta_id
LEFT JOIN ventas.comprobante c ON c.venta_id=v.id AND c.tipo_comprobante_codigo IN('01','03','NV')
JOIN maestros.producto p ON p.id=vd.producto_id JOIN inventario.lote l ON l.id=vl.lote_id;

COMMIT;
