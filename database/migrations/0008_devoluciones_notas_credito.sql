BEGIN;

ALTER TABLE ventas.venta DROP CONSTRAINT IF EXISTS venta_estado_check;
ALTER TABLE ventas.venta ADD CONSTRAINT venta_estado_check CHECK(estado IN ('BORRADOR','EMITIDA','DEVUELTA_PARCIAL','DEVUELTA_TOTAL','ANULADA'));

CREATE TABLE IF NOT EXISTS ventas.devolucion(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 venta_id bigint NOT NULL REFERENCES ventas.venta(id),
 comprobante_id bigint REFERENCES ventas.comprobante(id),
 fecha timestamptz NOT NULL DEFAULT clock_timestamp(),
 motivo varchar(300) NOT NULL,
 importe_total maestros.d_importe NOT NULL CHECK(importe_total>0),
 usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
 request_id uuid NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS ventas.devolucion_detalle(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 devolucion_id bigint NOT NULL REFERENCES ventas.devolucion(id),
 venta_detalle_id bigint NOT NULL REFERENCES ventas.venta_detalle(id),
 cantidad maestros.d_cantidad NOT NULL CHECK(cantidad>0),
 valor_venta maestros.d_importe NOT NULL,
 igv maestros.d_importe NOT NULL,
 importe_total maestros.d_importe NOT NULL
);
CREATE TABLE IF NOT EXISTS ventas.reembolso(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 devolucion_id bigint NOT NULL REFERENCES ventas.devolucion(id),
 metodo_pago_id bigint NOT NULL REFERENCES maestros.metodo_pago(id),
 importe maestros.d_importe NOT NULL CHECK(importe>0),
 referencia varchar(100),
 movimiento_caja_id bigint REFERENCES ventas.movimiento_caja(id),
 usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
 fecha timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION ventas.sp_registrar_devolucion(p_venta_id bigint,p_detalles jsonb,p_motivo text,p_serie varchar,p_reembolso jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS TABLE(devolucion_uuid uuid,nota_credito text,importe numeric) LANGUAGE plpgsql AS $$
DECLARE v_venta record;v_det jsonb;v_original record;v_cantidad numeric;v_devuelta numeric;v_valor numeric;v_igv numeric;v_total numeric;v_total_dev numeric:=0;v_devolucion_id bigint;v_numero bigint;v_numero_texto text;v_comprobante_id bigint;v_reembolso_total numeric:=0;v_pago jsonb;v_metodo record;v_movimiento bigint;v_total_cantidad numeric;v_total_devuelta numeric;
BEGIN
 SELECT d.uuid,d.importe_total INTO devolucion_uuid,importe FROM ventas.devolucion d WHERE d.request_id=p_request_id;IF FOUND THEN SELECT c.serie||'-'||lpad(c.numero::text,8,'0') INTO nota_credito FROM ventas.devolucion d JOIN ventas.comprobante c ON c.id=d.comprobante_id WHERE d.request_id=p_request_id;RETURN NEXT;RETURN;END IF;
 IF jsonb_typeof(p_detalles)<>'array' OR jsonb_array_length(p_detalles)=0 THEN RAISE EXCEPTION 'La devolución requiere detalles';END IF;
 IF length(trim(p_motivo))<5 THEN RAISE EXCEPTION 'Motivo de devolución obligatorio';END IF;
 SELECT * INTO v_venta FROM ventas.venta WHERE id=p_venta_id AND estado IN('EMITIDA','DEVUELTA_PARCIAL') FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Venta no disponible para devolución';END IF;
 INSERT INTO ventas.devolucion(venta_id,motivo,importe_total,usuario_id,request_id) VALUES(p_venta_id,p_motivo,0.01,p_usuario_id,p_request_id) RETURNING id,uuid INTO v_devolucion_id,devolucion_uuid;
 FOR v_det IN SELECT * FROM jsonb_array_elements(p_detalles) LOOP
  SELECT vd.*,p.controla_stock INTO v_original FROM ventas.venta_detalle vd JOIN maestros.producto p ON p.id=vd.producto_id WHERE vd.id=(v_det->>'venta_detalle_id')::bigint AND vd.venta_id=p_venta_id;IF NOT FOUND THEN RAISE EXCEPTION 'Detalle de venta inválido';END IF;
  v_cantidad=(v_det->>'cantidad')::numeric;SELECT COALESCE(sum(dd.cantidad),0) INTO v_devuelta FROM ventas.devolucion_detalle dd JOIN ventas.devolucion d ON d.id=dd.devolucion_id WHERE dd.venta_detalle_id=v_original.id;
  IF v_cantidad<=0 OR v_cantidad+v_devuelta>v_original.cantidad THEN RAISE EXCEPTION 'Cantidad de devolución inválida para %',v_original.descripcion;END IF;
  v_valor=round(v_original.valor_venta*v_cantidad/v_original.cantidad,2);v_igv=round(v_original.igv*v_cantidad/v_original.cantidad,2);v_total=round(v_original.importe_total*v_cantidad/v_original.cantidad,2);
  INSERT INTO ventas.devolucion_detalle(devolucion_id,venta_detalle_id,cantidad,valor_venta,igv,importe_total) VALUES(v_devolucion_id,v_original.id,v_cantidad,v_valor,v_igv,v_total);
  IF v_original.controla_stock THEN PERFORM inventario.fn_registrar_movimiento(v_venta.almacen_id,v_original.producto_id,NULL,'DEVOLUCION_VENTA','E',v_cantidad*v_original.factor_conversion,v_original.costo_unitario,'DEVOLUCION',v_devolucion_id,v_original.id,p_motivo,p_usuario_id,p_request_id);END IF;
  v_total_dev=v_total_dev+v_total;
 END LOOP;
 IF p_reembolso IS NOT NULL AND jsonb_typeof(p_reembolso)='array' THEN FOR v_pago IN SELECT * FROM jsonb_array_elements(p_reembolso) LOOP
  SELECT * INTO v_metodo FROM maestros.metodo_pago WHERE id=(v_pago->>'metodo_pago_id')::bigint AND activo;IF NOT FOUND THEN RAISE EXCEPTION 'Método de reembolso inválido';END IF;
  v_reembolso_total=v_reembolso_total+(v_pago->>'importe')::numeric;v_movimiento=NULL;
  IF v_metodo.afecta_caja THEN
   PERFORM 1 FROM ventas.turno_caja WHERE id=(v_pago->>'turno_caja_id')::bigint AND estado='ABIERTO' FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Se requiere un turno de caja abierto para el reembolso';END IF;
   INSERT INTO ventas.movimiento_caja(turno_caja_id,tipo,concepto,importe,usuario_id,request_id) VALUES((v_pago->>'turno_caja_id')::bigint,'EGRESO','Reembolso devolución',(v_pago->>'importe')::numeric,p_usuario_id,gen_random_uuid()) RETURNING id INTO v_movimiento;
  END IF;
  INSERT INTO ventas.reembolso(devolucion_id,metodo_pago_id,importe,referencia,movimiento_caja_id,usuario_id) VALUES(v_devolucion_id,v_metodo.id,(v_pago->>'importe')::numeric,v_pago->>'referencia',v_movimiento,p_usuario_id);
 END LOOP;END IF;
 IF abs(v_reembolso_total-v_total_dev)>0.01 THEN RAISE EXCEPTION 'El reembolso debe coincidir con la devolución';END IF;
 UPDATE ventas.devolucion SET importe_total=v_total_dev WHERE id=v_devolucion_id;
 SELECT numero,numero_formateado INTO v_numero,v_numero_texto FROM ventas.fn_siguiente_correlativo(v_venta.sucursal_id,'07',upper(p_serie));
 INSERT INTO ventas.comprobante(venta_id,tipo_comprobante_codigo,serie,numero,cliente_tipo_documento,cliente_numero_documento,cliente_nombre,cliente_direccion,comprobante_referencia_id,motivo_nota_texto)
 SELECT p_venta_id,'07',upper(p_serie),v_numero,c.cliente_tipo_documento,c.cliente_numero_documento,c.cliente_nombre,c.cliente_direccion,c.id,p_motivo FROM ventas.comprobante c WHERE c.venta_id=p_venta_id AND c.tipo_comprobante_codigo IN('01','03','NV') LIMIT 1 RETURNING id INTO v_comprobante_id;
 UPDATE ventas.devolucion SET comprobante_id=v_comprobante_id WHERE id=v_devolucion_id;
 SELECT COALESCE(sum(vd.cantidad),0) INTO v_total_cantidad FROM ventas.venta_detalle vd WHERE vd.venta_id=p_venta_id;
 SELECT COALESCE(sum(dd.cantidad),0) INTO v_total_devuelta FROM ventas.devolucion_detalle dd JOIN ventas.venta_detalle vd ON vd.id=dd.venta_detalle_id WHERE vd.venta_id=p_venta_id;
 UPDATE ventas.venta SET estado=CASE WHEN v_total_devuelta>=v_total_cantidad THEN 'DEVUELTA_TOTAL' ELSE 'DEVUELTA_PARCIAL' END,actualizado_en=clock_timestamp() WHERE id=p_venta_id;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'ventas','devolucion','CREAR',v_devolucion_id::text,jsonb_build_object('venta_id',p_venta_id,'total',v_total_dev,'nota',v_numero_texto),p_request_id);
 nota_credito=v_numero_texto;importe=v_total_dev;RETURN NEXT;
END $$;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES('VENTAS.DEVOLVER','VENTAS','DEVOLVER','Registrar devoluciones y notas de crédito internas') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' AND p.codigo='VENTAS.DEVOLVER' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='CAJERO' AND p.codigo='VENTAS.DEVOLVER' ON CONFLICT DO NOTHING;
COMMIT;
