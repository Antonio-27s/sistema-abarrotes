BEGIN;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_categoria(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NULLIF(trim(p_datos->>'nombre'),'') IS NULL THEN RAISE EXCEPTION 'Nombre obligatorio'; END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO maestros.categoria_producto(codigo,nombre,categoria_padre_id) VALUES(upper(p_datos->>'codigo'),p_datos->>'nombre',NULLIF(p_datos->>'categoria_padre_id','')::bigint) RETURNING id INTO v_id;
 ELSE
  v_id=(p_datos->>'id')::bigint; UPDATE maestros.categoria_producto SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',categoria_padre_id=NULLIF(p_datos->>'categoria_padre_id','')::bigint,activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'maestros','categoria_producto','GUARDAR',v_id::text,p_datos,p_request_id); RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_marca(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NULLIF(p_datos->>'id','') IS NULL THEN INSERT INTO maestros.marca(codigo,nombre) VALUES(upper(p_datos->>'codigo'),p_datos->>'nombre') RETURNING id INTO v_id;
 ELSE v_id=(p_datos->>'id')::bigint; UPDATE maestros.marca SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id; END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'maestros','marca','GUARDAR',v_id::text,p_datos,p_request_id); RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_producto(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NULLIF(trim(p_datos->>'sku'),'') IS NULL OR NULLIF(trim(p_datos->>'nombre'),'') IS NULL THEN RAISE EXCEPTION 'SKU y nombre son obligatorios'; END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO maestros.producto(sku,codigo_barras,nombre,descripcion,categoria_id,marca_id,unidad_medida_codigo,tipo_afectacion_igv_codigo,controla_stock,controla_lote,controla_vencimiento,stock_minimo,precio_compra_referencia,precio_venta,precio_incluye_igv,creado_por)
  VALUES(upper(p_datos->>'sku'),NULLIF(p_datos->>'codigo_barras',''),p_datos->>'nombre',p_datos->>'descripcion',NULLIF(p_datos->>'categoria_id','')::bigint,NULLIF(p_datos->>'marca_id','')::bigint,p_datos->>'unidad_medida_codigo',p_datos->>'tipo_afectacion_igv_codigo',COALESCE((p_datos->>'controla_stock')::boolean,true),COALESCE((p_datos->>'controla_lote')::boolean,false),COALESCE((p_datos->>'controla_vencimiento')::boolean,false),COALESCE((p_datos->>'stock_minimo')::numeric,0),COALESCE((p_datos->>'precio_compra_referencia')::numeric,0),COALESCE((p_datos->>'precio_venta')::numeric,0),COALESCE((p_datos->>'precio_incluye_igv')::boolean,true),p_usuario_id) RETURNING id INTO v_id;
 ELSE
  v_id=(p_datos->>'id')::bigint;
  UPDATE maestros.producto SET sku=upper(p_datos->>'sku'),codigo_barras=NULLIF(p_datos->>'codigo_barras',''),nombre=p_datos->>'nombre',descripcion=p_datos->>'descripcion',categoria_id=NULLIF(p_datos->>'categoria_id','')::bigint,marca_id=NULLIF(p_datos->>'marca_id','')::bigint,unidad_medida_codigo=p_datos->>'unidad_medida_codigo',tipo_afectacion_igv_codigo=p_datos->>'tipo_afectacion_igv_codigo',controla_stock=COALESCE((p_datos->>'controla_stock')::boolean,controla_stock),controla_lote=COALESCE((p_datos->>'controla_lote')::boolean,controla_lote),controla_vencimiento=COALESCE((p_datos->>'controla_vencimiento')::boolean,controla_vencimiento),stock_minimo=COALESCE((p_datos->>'stock_minimo')::numeric,stock_minimo),precio_compra_referencia=COALESCE((p_datos->>'precio_compra_referencia')::numeric,precio_compra_referencia),precio_venta=COALESCE((p_datos->>'precio_venta')::numeric,precio_venta),precio_incluye_igv=COALESCE((p_datos->>'precio_incluye_igv')::boolean,precio_incluye_igv),activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Producto inexistente'; END IF;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'maestros','producto','GUARDAR',v_id::text,p_datos,p_request_id); RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_guardar_almacen(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NULLIF(p_datos->>'id','') IS NULL THEN INSERT INTO inventario.almacen(codigo,sucursal_id,nombre) VALUES(upper(p_datos->>'codigo'),(p_datos->>'sucursal_id')::bigint,p_datos->>'nombre') RETURNING id INTO v_id;
 ELSE v_id=(p_datos->>'id')::bigint; UPDATE inventario.almacen SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id; END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'inventario','almacen','GUARDAR',v_id::text,p_datos,p_request_id); RETURN v_id;
END $$;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('PRODUCTOS.VER','PRODUCTOS','VER','Consultar productos'),('PRODUCTOS.CREAR','PRODUCTOS','CREAR','Crear productos'),('PRODUCTOS.EDITAR','PRODUCTOS','EDITAR','Editar productos'),('PRODUCTOS.CATALOGOS','PRODUCTOS','CATALOGOS','Administrar categorías y marcas'),
('INVENTARIO.VER','INVENTARIO','VER','Consultar existencias y kardex'),('ALMACENES.EDITAR','INVENTARIO','ALMACENES','Administrar almacenes')
ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN ('PRODUCTOS.VER','INVENTARIO.VER') WHERE r.codigo IN ('CAJERO','ALMACENERO') ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN ('PRODUCTOS.CREAR','PRODUCTOS.EDITAR','PRODUCTOS.CATALOGOS','ALMACENES.EDITAR') WHERE r.codigo='ALMACENERO' ON CONFLICT DO NOTHING;

COMMIT;
