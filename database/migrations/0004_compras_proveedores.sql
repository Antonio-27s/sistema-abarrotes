BEGIN;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_proveedor(
  p_datos jsonb,
  p_usuario_id bigint,
  p_request_id uuid
) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
  v_persona_id bigint;
  v_proveedor_id bigint;
  v_tipo varchar(2) := COALESCE(p_datos->>'tipo_documento_codigo', '6');
  v_documento text := p_datos->>'numero_documento';
BEGIN
  IF v_tipo = '6' AND NOT maestros.fn_validar_ruc(v_documento) THEN
    RAISE EXCEPTION 'RUC inválido' USING ERRCODE = 'P0001';
  END IF;
  IF NULLIF(trim(p_datos->>'razon_social'), '') IS NULL THEN
    RAISE EXCEPTION 'Razón social obligatoria' USING ERRCODE = 'P0001';
  END IF;

  IF NULLIF(p_datos->>'id', '') IS NULL THEN
    INSERT INTO maestros.persona(
      tipo_persona, tipo_documento_codigo, numero_documento, razon_social,
      nombre_comercial, direccion, ubigeo, telefono, email, creado_por
    ) VALUES (
      'JURIDICA', v_tipo, v_documento, p_datos->>'razon_social',
      p_datos->>'nombre_comercial', p_datos->>'direccion', NULLIF(p_datos->>'ubigeo',''),
      p_datos->>'telefono', NULLIF(p_datos->>'email','')::citext, p_usuario_id
    ) RETURNING id INTO v_persona_id;

    INSERT INTO maestros.proveedor(
      codigo, persona_id, contacto, telefono_contacto, dias_credito
    ) VALUES (
      upper(p_datos->>'codigo'), v_persona_id, p_datos->>'contacto',
      p_datos->>'telefono_contacto', COALESCE((p_datos->>'dias_credito')::smallint, 0)
    ) RETURNING id INTO v_proveedor_id;
  ELSE
    v_proveedor_id := (p_datos->>'id')::bigint;
    SELECT persona_id INTO v_persona_id
    FROM maestros.proveedor WHERE id = v_proveedor_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Proveedor inexistente'; END IF;

    UPDATE maestros.persona SET
      tipo_documento_codigo = v_tipo,
      numero_documento = v_documento,
      razon_social = p_datos->>'razon_social',
      nombre_comercial = p_datos->>'nombre_comercial',
      direccion = p_datos->>'direccion',
      ubigeo = NULLIF(p_datos->>'ubigeo',''),
      telefono = p_datos->>'telefono',
      email = NULLIF(p_datos->>'email','')::citext,
      activo = COALESCE((p_datos->>'activo')::boolean, activo)
    WHERE id = v_persona_id;

    UPDATE maestros.proveedor SET
      codigo = upper(p_datos->>'codigo'),
      contacto = p_datos->>'contacto',
      telefono_contacto = p_datos->>'telefono_contacto',
      dias_credito = COALESCE((p_datos->>'dias_credito')::smallint, dias_credito),
      activo = COALESCE((p_datos->>'activo')::boolean, activo)
    WHERE id = v_proveedor_id;
  END IF;

  INSERT INTO seguridad.auditoria(
    usuario_id, esquema, tabla, operacion, entidad_id, datos_nuevos, request_id
  ) VALUES (
    p_usuario_id, 'maestros', 'proveedor', 'GUARDAR', v_proveedor_id::text, p_datos, p_request_id
  );
  RETURN v_proveedor_id;
END $$;

CREATE OR REPLACE FUNCTION compras.sp_registrar_compra(
  p_cabecera jsonb,
  p_detalles jsonb,
  p_pagos jsonb,
  p_usuario_id bigint,
  p_request_id uuid
) RETURNS TABLE(compra_uuid uuid, importe_total numeric, saldo_pendiente numeric)
LANGUAGE plpgsql AS $$
DECLARE
  v_compra_id bigint;
  v_detalle_id bigint;
  v_det jsonb;
  v_pago jsonb;
  v_producto record;
  v_lote_id bigint;
  v_cantidad numeric;
  v_costo numeric;
  v_descuento numeric;
  v_base numeric;
  v_igv numeric;
  v_total numeric;
  v_gravado numeric := 0;
  v_exonerado numeric := 0;
  v_inafecto numeric := 0;
  v_igv_total numeric := 0;
  v_descuento_total numeric := 0;
  v_total_general numeric := 0;
  v_pagado numeric := 0;
  v_tasa numeric;
  v_sucursal_id bigint := (p_cabecera->>'sucursal_id')::bigint;
  v_almacen_id bigint := (p_cabecera->>'almacen_id')::bigint;
  v_proveedor_id bigint := (p_cabecera->>'proveedor_id')::bigint;
BEGIN
  SELECT c.uuid, c.importe_total, c.saldo_pendiente
  INTO compra_uuid, importe_total, saldo_pendiente
  FROM compras.compra c WHERE c.request_id = p_request_id;
  IF FOUND THEN RETURN NEXT; RETURN; END IF;

  IF jsonb_typeof(p_detalles) <> 'array' OR jsonb_array_length(p_detalles) = 0 THEN
    RAISE EXCEPTION 'La compra requiere al menos un detalle';
  END IF;
  PERFORM 1 FROM maestros.proveedor WHERE id=v_proveedor_id AND activo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Proveedor inexistente o inactivo'; END IF;
  PERFORM 1 FROM inventario.almacen WHERE id=v_almacen_id AND sucursal_id=v_sucursal_id AND activo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Almacén inválido para la sucursal'; END IF;
  SELECT e.porcentaje_igv INTO v_tasa
  FROM configuracion.sucursal s JOIN configuracion.empresa e ON e.id=s.empresa_id
  WHERE s.id=v_sucursal_id;

  INSERT INTO compras.compra(
    sucursal_id, almacen_id, proveedor_id, tipo_comprobante, serie, numero,
    fecha_emision, moneda_codigo, usuario_id, request_id
  ) VALUES (
    v_sucursal_id, v_almacen_id, v_proveedor_id, p_cabecera->>'tipo_comprobante',
    upper(p_cabecera->>'serie'), p_cabecera->>'numero', (p_cabecera->>'fecha_emision')::date,
    'PEN', p_usuario_id, p_request_id
  ) RETURNING id, uuid INTO v_compra_id, compra_uuid;

  FOR v_det IN SELECT * FROM jsonb_array_elements(p_detalles) LOOP
    SELECT p.*, a.categoria AS afectacion INTO v_producto
    FROM maestros.producto p
    JOIN maestros.tipo_afectacion_igv a ON a.codigo=p.tipo_afectacion_igv_codigo
    WHERE p.id=(v_det->>'producto_id')::bigint AND p.activo;
    IF NOT FOUND THEN RAISE EXCEPTION 'Producto inválido: %', v_det->>'producto_id'; END IF;

    v_cantidad := (v_det->>'cantidad')::numeric;
    v_costo := (v_det->>'costo_unitario')::numeric;
    v_descuento := COALESCE((v_det->>'descuento')::numeric, 0);
    IF v_cantidad <= 0 OR v_costo < 0 OR v_descuento < 0 THEN
      RAISE EXCEPTION 'Cantidad, costo o descuento inválido';
    END IF;
    v_base := round(v_cantidad*v_costo-v_descuento, 2);
    IF v_base < 0 THEN RAISE EXCEPTION 'Descuento excede el valor del detalle'; END IF;
    v_igv := CASE WHEN v_producto.afectacion='GRAVADO' THEN round(v_base*v_tasa/100,2) ELSE 0 END;
    v_total := v_base+v_igv;

    v_lote_id := NULL;
    IF NULLIF(v_det->>'numero_lote','') IS NOT NULL THEN
      INSERT INTO inventario.lote(producto_id,numero_lote,fecha_fabricacion,fecha_vencimiento)
      VALUES(v_producto.id,v_det->>'numero_lote',NULLIF(v_det->>'fecha_fabricacion','')::date,NULLIF(v_det->>'fecha_vencimiento','')::date)
      ON CONFLICT(producto_id,numero_lote) DO UPDATE SET
        fecha_fabricacion=COALESCE(EXCLUDED.fecha_fabricacion,inventario.lote.fecha_fabricacion),
        fecha_vencimiento=COALESCE(EXCLUDED.fecha_vencimiento,inventario.lote.fecha_vencimiento)
      RETURNING id INTO v_lote_id;
    ELSIF v_producto.controla_lote THEN
      RAISE EXCEPTION 'El producto % requiere lote', v_producto.nombre;
    END IF;

    INSERT INTO compras.compra_detalle(
      compra_id,producto_id,lote_id,cantidad,costo_unitario,descuento,
      tipo_afectacion_igv_codigo,tasa_igv,valor_compra,igv,importe_total
    ) VALUES (
      v_compra_id,v_producto.id,v_lote_id,v_cantidad,v_costo,v_descuento,
      v_producto.tipo_afectacion_igv_codigo,
      CASE WHEN v_producto.afectacion='GRAVADO' THEN v_tasa ELSE 0 END,
      v_base,v_igv,v_total
    ) RETURNING id INTO v_detalle_id;

    IF v_producto.controla_stock THEN
      PERFORM inventario.fn_registrar_movimiento(
        v_almacen_id,v_producto.id,v_lote_id,'COMPRA','E',v_cantidad,
        CASE WHEN v_cantidad=0 THEN 0 ELSE v_base/v_cantidad END,
        'COMPRA',v_compra_id,v_detalle_id,NULL,p_usuario_id,p_request_id
      );
    END IF;

    IF v_producto.afectacion='GRAVADO' THEN v_gravado:=v_gravado+v_base;
    ELSIF v_producto.afectacion='EXONERADO' THEN v_exonerado:=v_exonerado+v_base;
    ELSE v_inafecto:=v_inafecto+v_base; END IF;
    v_igv_total:=v_igv_total+v_igv;
    v_descuento_total:=v_descuento_total+v_descuento;
    v_total_general:=v_total_general+v_total;
  END LOOP;

  IF p_pagos IS NOT NULL AND jsonb_typeof(p_pagos)='array' THEN
    FOR v_pago IN SELECT * FROM jsonb_array_elements(p_pagos) LOOP
      IF (v_pago->>'importe')::numeric <= 0 THEN RAISE EXCEPTION 'Importe de pago inválido'; END IF;
      INSERT INTO compras.pago(compra_id,metodo_pago_id,importe,referencia,usuario_id,request_id)
      VALUES(v_compra_id,(v_pago->>'metodo_pago_id')::bigint,(v_pago->>'importe')::numeric,v_pago->>'referencia',p_usuario_id,gen_random_uuid());
      v_pagado:=v_pagado+(v_pago->>'importe')::numeric;
    END LOOP;
  END IF;
  IF v_pagado > v_total_general THEN RAISE EXCEPTION 'Los pagos exceden el total de compra'; END IF;

  UPDATE compras.compra SET
    subtotal_gravado=round(v_gravado,2),subtotal_exonerado=round(v_exonerado,2),
    subtotal_inafecto=round(v_inafecto,2),descuento_total=round(v_descuento_total,2),
    igv_total=round(v_igv_total,2),importe_total=round(v_total_general,2),
    saldo_pendiente=round(v_total_general-v_pagado,2)
  WHERE id=v_compra_id;

  INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id)
  VALUES(p_usuario_id,'compras','compra','CREAR',v_compra_id::text,jsonb_build_object('total',v_total_general),p_request_id);
  importe_total:=round(v_total_general,2); saldo_pendiente:=round(v_total_general-v_pagado,2);
  RETURN NEXT;
END $$;

CREATE OR REPLACE FUNCTION compras.sp_anular_compra(
  p_compra_id bigint,
  p_motivo text,
  p_usuario_id bigint,
  p_request_id uuid
) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_det record;
BEGIN
  IF NULLIF(trim(p_motivo),'') IS NULL THEN RAISE EXCEPTION 'Motivo obligatorio'; END IF;
  PERFORM 1 FROM compras.compra WHERE id=p_compra_id AND estado='REGISTRADA' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Compra inexistente o anulada'; END IF;
  FOR v_det IN
    SELECT d.*,c.almacen_id,p.controla_stock
    FROM compras.compra_detalle d JOIN compras.compra c ON c.id=d.compra_id
    JOIN maestros.producto p ON p.id=d.producto_id WHERE d.compra_id=p_compra_id
  LOOP
    IF v_det.controla_stock THEN
      PERFORM inventario.fn_registrar_movimiento(
        v_det.almacen_id,v_det.producto_id,v_det.lote_id,'DEVOLUCION_COMPRA','S',
        v_det.cantidad,v_det.costo_unitario,'COMPRA',p_compra_id,v_det.id,
        p_motivo,p_usuario_id,p_request_id
      );
    END IF;
  END LOOP;
  UPDATE compras.compra SET estado='ANULADA' WHERE id=p_compra_id;
  UPDATE compras.pago SET estado='ANULADO' WHERE compra_id=p_compra_id;
  INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id)
  VALUES(p_usuario_id,'compras','compra','ANULAR',p_compra_id::text,jsonb_build_object('motivo',p_motivo),p_request_id);
END $$;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('PROVEEDORES.VER','PROVEEDORES','VER','Consultar proveedores'),
('PROVEEDORES.CREAR','PROVEEDORES','CREAR','Crear proveedores'),
('PROVEEDORES.EDITAR','PROVEEDORES','EDITAR','Editar proveedores'),
('COMPRAS.VER','COMPRAS','VER','Consultar compras'),
('COMPRAS.ANULAR','COMPRAS','ANULAR','Anular compras')
ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id)
SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN'
ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id)
SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN (
  'PROVEEDORES.VER','PROVEEDORES.CREAR','PROVEEDORES.EDITAR','COMPRAS.VER','COMPRAS.CREAR','COMPRAS.ANULAR'
) WHERE r.codigo='ALMACENERO' ON CONFLICT DO NOTHING;

COMMIT;
