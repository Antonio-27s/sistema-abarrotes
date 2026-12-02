BEGIN;

INSERT INTO maestros.unidad_medida(codigo,nombre,simbolo,permite_decimales) VALUES
('SA','Saco','saco',false),('BG','Bolsa','bolsa',false),('DZN','Docena','doc',false)
ON CONFLICT(codigo) DO NOTHING;

ALTER TABLE maestros.producto_presentacion ADD COLUMN IF NOT EXISTS unidad_medida_codigo varchar(3) REFERENCES maestros.unidad_medida(codigo);
UPDATE maestros.producto_presentacion pp SET unidad_medida_codigo=p.unidad_medida_codigo FROM maestros.producto p WHERE p.id=pp.producto_id AND pp.unidad_medida_codigo IS NULL;
ALTER TABLE maestros.producto_presentacion ALTER COLUMN unidad_medida_codigo SET NOT NULL;
ALTER TABLE maestros.lista_precio ADD COLUMN IF NOT EXISTS sucursal_id bigint REFERENCES configuracion.sucursal(id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_lista_predeterminada_sucursal ON maestros.lista_precio(sucursal_id) WHERE es_predeterminada AND activo;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_presentacion(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF (p_datos->>'factor_conversion')::numeric<=0 THEN RAISE EXCEPTION 'El factor debe ser mayor que cero';END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO maestros.producto_presentacion(producto_id,codigo,nombre,codigo_barras,factor_conversion,precio_venta,unidad_medida_codigo)
  VALUES((p_datos->>'producto_id')::bigint,upper(p_datos->>'codigo'),p_datos->>'nombre',NULLIF(p_datos->>'codigo_barras',''),(p_datos->>'factor_conversion')::numeric,NULLIF(p_datos->>'precio_venta','')::numeric,p_datos->>'unidad_medida_codigo') RETURNING id INTO v_id;
 ELSE
  v_id=(p_datos->>'id')::bigint;UPDATE maestros.producto_presentacion SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',codigo_barras=NULLIF(p_datos->>'codigo_barras',''),factor_conversion=(p_datos->>'factor_conversion')::numeric,precio_venta=NULLIF(p_datos->>'precio_venta','')::numeric,unidad_medida_codigo=p_datos->>'unidad_medida_codigo',activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;IF NOT FOUND THEN RAISE EXCEPTION 'Presentación inexistente';END IF;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'maestros','producto_presentacion','GUARDAR',v_id::text,p_datos,p_request_id);RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_lista_precio(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;v_item jsonb;
BEGIN
 IF COALESCE((p_datos->>'es_predeterminada')::boolean,false) THEN UPDATE maestros.lista_precio SET es_predeterminada=false WHERE sucursal_id=(p_datos->>'sucursal_id')::bigint AND id<>COALESCE(NULLIF(p_datos->>'id','')::bigint,0);END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN INSERT INTO maestros.lista_precio(codigo,nombre,es_predeterminada,sucursal_id) VALUES(upper(p_datos->>'codigo'),p_datos->>'nombre',COALESCE((p_datos->>'es_predeterminada')::boolean,false),(p_datos->>'sucursal_id')::bigint) RETURNING id INTO v_id;
 ELSE v_id=(p_datos->>'id')::bigint;UPDATE maestros.lista_precio SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',es_predeterminada=COALESCE((p_datos->>'es_predeterminada')::boolean,false),activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;END IF;
 IF p_datos?'items' THEN
  DELETE FROM maestros.lista_precio_detalle WHERE lista_precio_id=v_id;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_datos->'items') LOOP INSERT INTO maestros.lista_precio_detalle(lista_precio_id,producto_id,presentacion_id,precio) VALUES(v_id,(v_item->>'producto_id')::bigint,NULLIF(v_item->>'presentacion_id','')::bigint,(v_item->>'precio')::numeric);END LOOP;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'maestros','lista_precio','GUARDAR',v_id::text,p_datos,p_request_id);RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION maestros.fn_precio_venta(p_producto_id bigint,p_presentacion_id bigint,p_lista_id bigint)
RETURNS numeric LANGUAGE sql STABLE AS $$
 SELECT COALESCE((SELECT d.precio FROM maestros.lista_precio_detalle d WHERE d.lista_precio_id=p_lista_id AND d.producto_id=p_producto_id AND d.presentacion_id IS NOT DISTINCT FROM p_presentacion_id),
 (SELECT pp.precio_venta FROM maestros.producto_presentacion pp WHERE pp.id=p_presentacion_id AND pp.producto_id=p_producto_id AND pp.activo),
 (SELECT CASE WHEN p_presentacion_id IS NULL THEN p.precio_venta ELSE p.precio_venta*pp.factor_conversion END FROM maestros.producto p LEFT JOIN maestros.producto_presentacion pp ON pp.id=p_presentacion_id WHERE p.id=p_producto_id))
$$;

ALTER TABLE ventas.venta ADD COLUMN IF NOT EXISTS lista_precio_id bigint REFERENCES maestros.lista_precio(id);
CREATE OR REPLACE FUNCTION ventas.fn_asignar_lista_predeterminada() RETURNS trigger LANGUAGE plpgsql AS $$ DECLARE v_config text;BEGIN v_config=current_setting('app.price_list_id',true);IF NEW.lista_precio_id IS NULL AND NULLIF(v_config,'') IS NOT NULL THEN SELECT id INTO NEW.lista_precio_id FROM maestros.lista_precio WHERE id=v_config::bigint AND sucursal_id=NEW.sucursal_id AND activo;IF NOT FOUND THEN RAISE EXCEPTION 'Lista de precios inválida para la sucursal';END IF;END IF;IF NEW.lista_precio_id IS NULL THEN SELECT id INTO NEW.lista_precio_id FROM maestros.lista_precio WHERE sucursal_id=NEW.sucursal_id AND es_predeterminada AND activo LIMIT 1;END IF;RETURN NEW;END $$;
DROP TRIGGER IF EXISTS trg_venta_lista_precio ON ventas.venta;
CREATE TRIGGER trg_venta_lista_precio BEFORE INSERT ON ventas.venta FOR EACH ROW EXECUTE FUNCTION ventas.fn_asignar_lista_predeterminada();
CREATE OR REPLACE FUNCTION ventas.fn_validar_presentacion_precio() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_factor numeric:=1;v_precio numeric;v_lista bigint;
BEGIN
 SELECT lista_precio_id INTO v_lista FROM ventas.venta WHERE id=NEW.venta_id;
 IF NEW.presentacion_id IS NOT NULL THEN SELECT factor_conversion INTO v_factor FROM maestros.producto_presentacion WHERE id=NEW.presentacion_id AND producto_id=NEW.producto_id AND activo;IF NOT FOUND THEN RAISE EXCEPTION 'Presentación inválida para el producto';END IF;END IF;
 v_precio=maestros.fn_precio_venta(NEW.producto_id,NEW.presentacion_id,v_lista);
 IF abs(NEW.factor_conversion-v_factor)>0.000001 THEN RAISE EXCEPTION 'Factor de conversión inválido';END IF;
 IF abs(NEW.precio_unitario-v_precio)>0.01 THEN RAISE EXCEPTION 'Precio no autorizado. Esperado %, recibido %',v_precio,NEW.precio_unitario;END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_validar_presentacion_precio ON ventas.venta_detalle;
CREATE TRIGGER trg_validar_presentacion_precio BEFORE INSERT ON ventas.venta_detalle FOR EACH ROW EXECUTE FUNCTION ventas.fn_validar_presentacion_precio();

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('PRECIOS.VER','PRECIOS','VER','Consultar presentaciones y listas de precios'),('PRECIOS.EDITAR','PRECIOS','EDITAR','Administrar presentaciones y listas de precios') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' AND p.codigo IN('PRECIOS.VER','PRECIOS.EDITAR') ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo IN('CAJERO','ALMACENERO') AND p.codigo='PRECIOS.VER' ON CONFLICT DO NOTHING;
COMMIT;
