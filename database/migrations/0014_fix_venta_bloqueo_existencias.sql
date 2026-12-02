-- Corrige el bloqueo de existencias al registrar ventas.
-- PostgreSQL rechaza FOR UPDATE cuando la consulta usa DISTINCT.
BEGIN;

CREATE OR REPLACE FUNCTION ventas.sp_registrar_venta(
 p_cabecera jsonb,p_detalles jsonb,p_pagos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS TABLE(venta_uuid uuid,comprobante_numero text) LANGUAGE plpgsql AS $$
DECLARE
 v_venta_id bigint; v_sucursal bigint:=(p_cabecera->>'sucursal_id')::bigint; v_almacen bigint:=(p_cabecera->>'almacen_id')::bigint;
 v_turno bigint:=(p_cabecera->>'turno_caja_id')::bigint; v_cliente bigint:=NULLIF(p_cabecera->>'cliente_id','')::bigint;
 v_tipo varchar:=p_cabecera->>'tipo_comprobante'; v_serie varchar:=upper(p_cabecera->>'serie'); v_tasa numeric; v_det jsonb; v_pag jsonb;
 v_prod record; v_cant numeric; v_factor numeric; v_precio numeric; v_desc numeric; v_bruto numeric; v_base numeric; v_igv numeric; v_total numeric;
 v_gravado numeric:=0; v_exonerado numeric:=0; v_inafecto numeric:=0; v_igv_total numeric:=0; v_total_general numeric:=0; v_desc_total numeric:=0;
 v_det_id bigint; v_num bigint; v_numero text; v_pagado numeric:=0; v_pago_id bigint; v_metodo record; v_cliente_doc record;
BEGIN
 IF EXISTS(SELECT 1 FROM ventas.venta WHERE request_id=p_request_id) THEN
   RETURN QUERY SELECT v.uuid,c.serie||'-'||lpad(c.numero::text,8,'0') FROM ventas.venta v LEFT JOIN ventas.comprobante c ON c.venta_id=v.id WHERE v.request_id=p_request_id; RETURN;
 END IF;
 IF jsonb_typeof(p_detalles)<>'array' OR jsonb_array_length(p_detalles)=0 THEN RAISE EXCEPTION 'La venta requiere detalles'; END IF;
 SELECT e.porcentaje_igv INTO v_tasa FROM configuracion.sucursal s JOIN configuracion.empresa e ON e.id=s.empresa_id WHERE s.id=v_sucursal AND s.activo;
 IF NOT FOUND THEN RAISE EXCEPTION 'Sucursal inválida'; END IF;
 PERFORM 1 FROM inventario.almacen WHERE id=v_almacen AND sucursal_id=v_sucursal AND activo; IF NOT FOUND THEN RAISE EXCEPTION 'Almacén inválido'; END IF;
 PERFORM 1 FROM ventas.turno_caja tc JOIN ventas.caja c ON c.id=tc.caja_id WHERE tc.id=v_turno AND tc.estado='ABIERTO' AND c.sucursal_id=v_sucursal; IF NOT FOUND THEN RAISE EXCEPTION 'Turno de caja inválido'; END IF;
 IF v_tipo='01' THEN
   SELECT p.tipo_documento_codigo,p.numero_documento,p.razon_social INTO v_cliente_doc FROM maestros.cliente c JOIN maestros.persona p ON p.id=c.persona_id WHERE c.id=v_cliente;
   IF NOT FOUND OR v_cliente_doc.tipo_documento_codigo<>'6' OR NOT maestros.fn_validar_ruc(v_cliente_doc.numero_documento) THEN RAISE EXCEPTION 'Factura requiere cliente con RUC válido'; END IF;
 END IF;
 -- Bloqueo determinista sin DISTINCT (PostgreSQL no permite FOR UPDATE con DISTINCT).
 PERFORM e.producto_id
 FROM inventario.existencia e
 WHERE e.almacen_id=v_almacen
   AND e.producto_id IN (
     SELECT (x->>'producto_id')::bigint
     FROM jsonb_array_elements(p_detalles) x
   )
 ORDER BY e.producto_id
 FOR UPDATE;
 INSERT INTO ventas.venta(sucursal_id,almacen_id,turno_caja_id,cliente_id,moneda_codigo,estado,usuario_id,request_id)
 VALUES(v_sucursal,v_almacen,v_turno,v_cliente,'PEN','BORRADOR',p_usuario_id,p_request_id) RETURNING id,uuid INTO v_venta_id,venta_uuid;
 FOR v_det IN SELECT * FROM jsonb_array_elements(p_detalles) LOOP
   SELECT p.*,a.categoria afectacion,e.costo_promedio INTO v_prod FROM maestros.producto p JOIN maestros.tipo_afectacion_igv a ON a.codigo=p.tipo_afectacion_igv_codigo LEFT JOIN inventario.existencia e ON e.almacen_id=v_almacen AND e.producto_id=p.id WHERE p.id=(v_det->>'producto_id')::bigint AND p.activo;
   IF NOT FOUND THEN RAISE EXCEPTION 'Producto inválido'; END IF;
   v_cant:=(v_det->>'cantidad')::numeric; v_factor:=COALESCE((v_det->>'factor_conversion')::numeric,1); v_precio:=(v_det->>'precio_unitario')::numeric; v_desc:=COALESCE((v_det->>'descuento')::numeric,0);
   IF v_cant<=0 OR v_precio<0 OR v_desc<0 THEN RAISE EXCEPTION 'Cantidad, precio o descuento inválido'; END IF;
   v_bruto:=round(v_cant*v_precio-v_desc,2); IF v_bruto<0 THEN RAISE EXCEPTION 'Descuento excede importe'; END IF;
   IF v_prod.afectacion='GRAVADO' THEN
     IF v_prod.precio_incluye_igv THEN v_base:=round(v_bruto/(1+v_tasa/100),2);v_igv:=v_bruto-v_base;v_total:=v_bruto;
     ELSE v_base:=v_bruto;v_igv:=round(v_base*v_tasa/100,2);v_total:=v_base+v_igv; END IF; v_gravado:=v_gravado+v_base;
   ELSE v_base:=v_bruto;v_igv:=0;v_total:=v_bruto; IF v_prod.afectacion='EXONERADO' THEN v_exonerado:=v_exonerado+v_base; ELSE v_inafecto:=v_inafecto+v_base; END IF; END IF;
   INSERT INTO ventas.venta_detalle(venta_id,producto_id,presentacion_id,descripcion,cantidad,factor_conversion,cantidad_base,precio_unitario,precio_incluye_igv,descuento,tipo_afectacion_igv_codigo,tasa_igv,valor_venta,igv,importe_total,costo_unitario)
   VALUES(v_venta_id,v_prod.id,NULLIF(v_det->>'presentacion_id','')::bigint,v_prod.nombre,v_cant,v_factor,v_cant*v_factor,v_precio,v_prod.precio_incluye_igv,v_desc,v_prod.tipo_afectacion_igv_codigo,CASE WHEN v_prod.afectacion='GRAVADO' THEN v_tasa ELSE 0 END,v_base,v_igv,v_total,COALESCE(v_prod.costo_promedio,0)) RETURNING id INTO v_det_id;
   IF v_prod.controla_stock THEN PERFORM inventario.fn_registrar_movimiento(v_almacen,v_prod.id,NULL,'VENTA','S',v_cant*v_factor,COALESCE(v_prod.costo_promedio,0),'VENTA',v_venta_id,v_det_id,NULL,p_usuario_id,p_request_id); END IF;
   v_igv_total:=v_igv_total+v_igv;v_total_general:=v_total_general+v_total;v_desc_total:=v_desc_total+v_desc;
 END LOOP;
 IF p_pagos IS NOT NULL AND jsonb_typeof(p_pagos)='array' THEN
  FOR v_pag IN SELECT * FROM jsonb_array_elements(p_pagos) LOOP
   SELECT * INTO v_metodo FROM maestros.metodo_pago WHERE id=(v_pag->>'metodo_pago_id')::bigint AND activo; IF NOT FOUND THEN RAISE EXCEPTION 'Método de pago inválido'; END IF;
   IF v_metodo.requiere_referencia AND NULLIF(v_pag->>'referencia','') IS NULL THEN RAISE EXCEPTION 'Método de pago requiere referencia'; END IF;
   INSERT INTO ventas.pago(venta_id,metodo_pago_id,importe,referencia,entidad_financiera,ultimos_4_digitos,usuario_id,request_id)
   VALUES(v_venta_id,v_metodo.id,(v_pag->>'importe')::numeric,v_pag->>'referencia',v_pag->>'entidad_financiera',NULLIF(v_pag->>'ultimos_4_digitos',''),p_usuario_id,gen_random_uuid()) RETURNING id INTO v_pago_id;
   v_pagado:=v_pagado+(v_pag->>'importe')::numeric;
   IF v_metodo.afecta_caja AND v_metodo.tipo<>'CREDITO' THEN INSERT INTO ventas.movimiento_caja(turno_caja_id,tipo,concepto,importe,pago_id,usuario_id,request_id) VALUES(v_turno,'INGRESO','Pago de venta', (v_pag->>'importe')::numeric,v_pago_id,p_usuario_id,gen_random_uuid()); END IF;
  END LOOP;
 END IF;
 IF v_pagado>v_total_general THEN RAISE EXCEPTION 'Pagos exceden total de venta'; END IF;
 UPDATE ventas.venta SET estado='EMITIDA',subtotal_gravado=round(v_gravado,2),subtotal_exonerado=round(v_exonerado,2),subtotal_inafecto=round(v_inafecto,2),descuento_total=round(v_desc_total,2),igv_total=round(v_igv_total,2),importe_total=round(v_total_general,2),saldo_pendiente=round(v_total_general-v_pagado,2),actualizado_en=clock_timestamp() WHERE id=v_venta_id;
 SELECT numero,numero_formateado INTO v_num,v_numero FROM ventas.fn_siguiente_correlativo(v_sucursal,v_tipo,v_serie);
 INSERT INTO ventas.comprobante(venta_id,tipo_comprobante_codigo,serie,numero,cliente_tipo_documento,cliente_numero_documento,cliente_nombre,cliente_direccion)
 SELECT v_venta_id,v_tipo,v_serie,v_num,p.tipo_documento_codigo,p.numero_documento,COALESCE(p.razon_social,concat_ws(' ',p.nombres,p.apellido_paterno,p.apellido_materno),'CLIENTE VARIOS'),p.direccion FROM (SELECT 1) z LEFT JOIN maestros.cliente c ON c.id=v_cliente LEFT JOIN maestros.persona p ON p.id=c.persona_id;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'ventas','venta','CREAR',v_venta_id::text,jsonb_build_object('total',v_total_general,'comprobante',v_numero),p_request_id);
 comprobante_numero:=v_numero; RETURN NEXT;
END $$;

COMMIT;
