BEGIN;
CREATE TABLE inventario.transferencia(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,numero bigint NOT NULL,
 sucursal_origen_id bigint NOT NULL REFERENCES configuracion.sucursal(id),almacen_origen_id bigint NOT NULL REFERENCES inventario.almacen(id),
 sucursal_destino_id bigint NOT NULL REFERENCES configuracion.sucursal(id),almacen_destino_id bigint NOT NULL REFERENCES inventario.almacen(id),
 estado varchar(20) NOT NULL DEFAULT 'BORRADOR' CHECK(estado IN('BORRADOR','ENVIADA','RECIBIDA_PARCIAL','RECIBIDA','CANCELADA')),
 observacion varchar(300),fecha_entrega_estimada date,fecha_creacion timestamptz NOT NULL DEFAULT clock_timestamp(),fecha_envio timestamptz,fecha_recepcion timestamptz,
 usuario_creacion_id bigint NOT NULL REFERENCES seguridad.usuario(id),usuario_envio_id bigint REFERENCES seguridad.usuario(id),usuario_recepcion_id bigint REFERENCES seguridad.usuario(id),request_id uuid NOT NULL UNIQUE,
 CHECK(almacen_origen_id<>almacen_destino_id),UNIQUE(sucursal_origen_id,numero)
);
CREATE SEQUENCE inventario.transferencia_numero_seq;
CREATE TABLE inventario.transferencia_detalle(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,transferencia_id bigint NOT NULL REFERENCES inventario.transferencia(id),producto_id bigint NOT NULL REFERENCES maestros.producto(id),cantidad_solicitada maestros.d_cantidad NOT NULL CHECK(cantidad_solicitada>0),cantidad_enviada maestros.d_cantidad NOT NULL DEFAULT 0,cantidad_recibida maestros.d_cantidad NOT NULL DEFAULT 0,cantidad_aceptada maestros.d_cantidad NOT NULL DEFAULT 0,costo_unitario numeric(18,6) NOT NULL DEFAULT 0,UNIQUE(transferencia_id,producto_id)
);
CREATE TABLE inventario.transferencia_detalle_lote(
 transferencia_detalle_id bigint NOT NULL REFERENCES inventario.transferencia_detalle(id),lote_id bigint NOT NULL REFERENCES inventario.lote(id),cantidad_enviada maestros.d_cantidad NOT NULL CHECK(cantidad_enviada>0),cantidad_recibida maestros.d_cantidad NOT NULL DEFAULT 0,PRIMARY KEY(transferencia_detalle_id,lote_id)
);
CREATE TABLE inventario.transferencia_recepcion(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,transferencia_id bigint NOT NULL REFERENCES inventario.transferencia(id),fecha timestamptz NOT NULL DEFAULT clock_timestamp(),usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),observacion varchar(300),request_id uuid NOT NULL UNIQUE
);
CREATE TABLE inventario.transferencia_recepcion_detalle(
 recepcion_id bigint NOT NULL REFERENCES inventario.transferencia_recepcion(id),transferencia_detalle_id bigint NOT NULL REFERENCES inventario.transferencia_detalle(id),
 cantidad maestros.d_cantidad NOT NULL CHECK(cantidad>0),condicion varchar(15) NOT NULL DEFAULT 'CONFORME' CHECK(condicion IN('CONFORME','FALTANTE','DANADO')),motivo varchar(300),
 PRIMARY KEY(recepcion_id,transferencia_detalle_id),CHECK(condicion='CONFORME' OR length(trim(motivo))>=5)
);

CREATE OR REPLACE FUNCTION inventario.sp_crear_transferencia(p_cabecera jsonb,p_detalles jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_id bigint;v_uuid uuid;v_det jsonb;v_so bigint;v_sd bigint;
BEGIN
 SELECT uuid INTO v_uuid FROM inventario.transferencia WHERE request_id=p_request_id;IF FOUND THEN RETURN v_uuid;END IF;
 SELECT sucursal_id INTO v_so FROM inventario.almacen WHERE id=(p_cabecera->>'almacen_origen_id')::bigint AND activo;SELECT sucursal_id INTO v_sd FROM inventario.almacen WHERE id=(p_cabecera->>'almacen_destino_id')::bigint AND activo;
 IF v_so IS NULL OR v_sd IS NULL OR (p_cabecera->>'almacen_origen_id')=(p_cabecera->>'almacen_destino_id') THEN RAISE EXCEPTION 'Almacenes inválidos';END IF;
 IF jsonb_typeof(p_detalles)<>'array' OR jsonb_array_length(p_detalles)=0 THEN RAISE EXCEPTION 'La transferencia requiere productos';END IF;
 INSERT INTO inventario.transferencia(numero,sucursal_origen_id,almacen_origen_id,sucursal_destino_id,almacen_destino_id,observacion,fecha_entrega_estimada,usuario_creacion_id,request_id)
 VALUES(nextval('inventario.transferencia_numero_seq'),v_so,(p_cabecera->>'almacen_origen_id')::bigint,v_sd,(p_cabecera->>'almacen_destino_id')::bigint,p_cabecera->>'observacion',NULLIF(p_cabecera->>'fecha_entrega_estimada','')::date,p_usuario_id,p_request_id) RETURNING id,uuid INTO v_id,v_uuid;
 FOR v_det IN SELECT * FROM jsonb_array_elements(p_detalles) LOOP INSERT INTO inventario.transferencia_detalle(transferencia_id,producto_id,cantidad_solicitada) VALUES(v_id,(v_det->>'producto_id')::bigint,(v_det->>'cantidad')::numeric);END LOOP;
 RETURN v_uuid;
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_actualizar_transferencia(p_transferencia_id bigint,p_cabecera jsonb,p_detalles jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_t record;v_det jsonb;v_so bigint;v_sd bigint;
BEGIN
 SELECT * INTO v_t FROM inventario.transferencia WHERE id=p_transferencia_id AND estado='BORRADOR' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Solo se puede editar una transferencia en borrador';END IF;
 SELECT sucursal_id INTO v_so FROM inventario.almacen WHERE id=(p_cabecera->>'almacen_origen_id')::bigint AND activo;
 SELECT sucursal_id INTO v_sd FROM inventario.almacen WHERE id=(p_cabecera->>'almacen_destino_id')::bigint AND activo;
 IF v_so IS NULL OR v_sd IS NULL OR v_so<>v_t.sucursal_origen_id OR (p_cabecera->>'almacen_origen_id')=(p_cabecera->>'almacen_destino_id') THEN RAISE EXCEPTION 'Almacenes inválidos para la sucursal origen';END IF;
 IF jsonb_typeof(p_detalles)<>'array' OR jsonb_array_length(p_detalles)=0 THEN RAISE EXCEPTION 'La transferencia requiere productos';END IF;
 UPDATE inventario.transferencia SET almacen_origen_id=(p_cabecera->>'almacen_origen_id')::bigint,sucursal_destino_id=v_sd,almacen_destino_id=(p_cabecera->>'almacen_destino_id')::bigint,observacion=p_cabecera->>'observacion',fecha_entrega_estimada=NULLIF(p_cabecera->>'fecha_entrega_estimada','')::date WHERE id=p_transferencia_id;
 DELETE FROM inventario.transferencia_detalle WHERE transferencia_id=p_transferencia_id;
 FOR v_det IN SELECT * FROM jsonb_array_elements(p_detalles) LOOP
  INSERT INTO inventario.transferencia_detalle(transferencia_id,producto_id,cantidad_solicitada) VALUES(p_transferencia_id,(v_det->>'producto_id')::bigint,(v_det->>'cantidad')::numeric);
 END LOOP;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'inventario','transferencia','ACTUALIZAR_BORRADOR',p_transferencia_id::text,jsonb_build_object('detalles',jsonb_array_length(p_detalles)),p_request_id);
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_enviar_transferencia(p_transferencia_id bigint,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_t record;v_d record;v_l record;v_controla boolean;v_costo numeric;
BEGIN
 SELECT * INTO v_t FROM inventario.transferencia WHERE id=p_transferencia_id AND estado='BORRADOR' FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Transferencia no disponible para envío';END IF;
 FOR v_d IN SELECT * FROM inventario.transferencia_detalle WHERE transferencia_id=p_transferencia_id ORDER BY producto_id LOOP
  SELECT controla_lote INTO v_controla FROM maestros.producto WHERE id=v_d.producto_id;SELECT costo_promedio INTO v_costo FROM inventario.existencia WHERE almacen_id=v_t.almacen_origen_id AND producto_id=v_d.producto_id;
  IF v_controla THEN
   FOR v_l IN SELECT * FROM inventario.fn_lotes_fefo(v_t.almacen_origen_id,v_d.producto_id,v_d.cantidad_solicitada) LOOP
    PERFORM inventario.fn_registrar_movimiento(v_t.almacen_origen_id,v_d.producto_id,v_l.lote_id,'TRANSFERENCIA','S',v_l.cantidad,COALESCE(v_costo,0),'TRANSFERENCIA',p_transferencia_id,v_d.id,'Envío a almacén destino',p_usuario_id,p_request_id);
    INSERT INTO inventario.transferencia_detalle_lote(transferencia_detalle_id,lote_id,cantidad_enviada) VALUES(v_d.id,v_l.lote_id,v_l.cantidad);
   END LOOP;
  ELSE PERFORM inventario.fn_registrar_movimiento(v_t.almacen_origen_id,v_d.producto_id,NULL,'TRANSFERENCIA','S',v_d.cantidad_solicitada,COALESCE(v_costo,0),'TRANSFERENCIA',p_transferencia_id,v_d.id,'Envío a almacén destino',p_usuario_id,p_request_id);END IF;
  UPDATE inventario.transferencia_detalle SET cantidad_enviada=cantidad_solicitada,costo_unitario=COALESCE(v_costo,0) WHERE id=v_d.id;
 END LOOP;
 UPDATE inventario.transferencia SET estado='ENVIADA',fecha_envio=clock_timestamp(),usuario_envio_id=p_usuario_id WHERE id=p_transferencia_id;
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_recibir_transferencia(p_transferencia_id bigint,p_detalles jsonb,p_observacion text,p_usuario_id bigint,p_request_id uuid)
RETURNS varchar LANGUAGE plpgsql AS $$
DECLARE v_t record;v_json jsonb;v_d record;v_cantidad numeric;v_pendiente numeric;v_l record;v_tomar numeric;v_recepcion bigint;v_estado varchar;v_condicion varchar;
BEGIN
 IF EXISTS(SELECT 1 FROM inventario.transferencia_recepcion WHERE request_id=p_request_id) THEN RETURN (SELECT estado FROM inventario.transferencia WHERE id=p_transferencia_id);END IF;
 SELECT * INTO v_t FROM inventario.transferencia WHERE id=p_transferencia_id AND estado IN('ENVIADA','RECIBIDA_PARCIAL') FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Transferencia no disponible para recepción';END IF;
 INSERT INTO inventario.transferencia_recepcion(transferencia_id,usuario_id,observacion,request_id) VALUES(p_transferencia_id,p_usuario_id,p_observacion,p_request_id) RETURNING id INTO v_recepcion;
 FOR v_json IN SELECT * FROM jsonb_array_elements(p_detalles) LOOP
  SELECT * INTO v_d FROM inventario.transferencia_detalle WHERE id=(v_json->>'detalle_id')::bigint AND transferencia_id=p_transferencia_id FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Detalle inválido';END IF;
  v_cantidad=(v_json->>'cantidad')::numeric;v_condicion=COALESCE(v_json->>'condicion','CONFORME');v_pendiente=v_d.cantidad_enviada-v_d.cantidad_recibida;IF v_cantidad<=0 OR v_cantidad>v_pendiente THEN RAISE EXCEPTION 'Cantidad recibida inválida';END IF;
  INSERT INTO inventario.transferencia_recepcion_detalle(recepcion_id,transferencia_detalle_id,cantidad,condicion,motivo) VALUES(v_recepcion,v_d.id,v_cantidad,COALESCE(v_json->>'condicion','CONFORME'),v_json->>'motivo');
  IF v_condicion='CONFORME' THEN
   IF EXISTS(SELECT 1 FROM inventario.transferencia_detalle_lote WHERE transferencia_detalle_id=v_d.id) THEN
    FOR v_l IN SELECT * FROM inventario.transferencia_detalle_lote WHERE transferencia_detalle_id=v_d.id AND cantidad_recibida<cantidad_enviada ORDER BY lote_id FOR UPDATE LOOP EXIT WHEN v_cantidad<=0;v_tomar=least(v_cantidad,v_l.cantidad_enviada-v_l.cantidad_recibida);PERFORM inventario.fn_registrar_movimiento(v_t.almacen_destino_id,v_d.producto_id,v_l.lote_id,'TRANSFERENCIA','E',v_tomar,v_d.costo_unitario,'TRANSFERENCIA',p_transferencia_id,v_d.id,'Recepción conforme de transferencia',p_usuario_id,p_request_id);UPDATE inventario.transferencia_detalle_lote SET cantidad_recibida=cantidad_recibida+v_tomar WHERE transferencia_detalle_id=v_d.id AND lote_id=v_l.lote_id;v_cantidad=v_cantidad-v_tomar;END LOOP;
   ELSE PERFORM inventario.fn_registrar_movimiento(v_t.almacen_destino_id,v_d.producto_id,NULL,'TRANSFERENCIA','E',v_cantidad,v_d.costo_unitario,'TRANSFERENCIA',p_transferencia_id,v_d.id,'Recepción conforme de transferencia',p_usuario_id,p_request_id);END IF;
  END IF;
  UPDATE inventario.transferencia_detalle SET cantidad_recibida=cantidad_recibida+(v_json->>'cantidad')::numeric,cantidad_aceptada=cantidad_aceptada+CASE WHEN v_condicion='CONFORME' THEN (v_json->>'cantidad')::numeric ELSE 0 END WHERE id=v_d.id;
 END LOOP;
 IF EXISTS(SELECT 1 FROM inventario.transferencia_detalle WHERE transferencia_id=p_transferencia_id AND cantidad_recibida<cantidad_enviada) THEN v_estado='RECIBIDA_PARCIAL';ELSE v_estado='RECIBIDA';END IF;
 UPDATE inventario.transferencia SET estado=v_estado,fecha_recepcion=CASE WHEN v_estado='RECIBIDA' THEN clock_timestamp() ELSE fecha_recepcion END,usuario_recepcion_id=p_usuario_id WHERE id=p_transferencia_id;RETURN v_estado;
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_cancelar_transferencia(p_transferencia_id bigint,p_motivo text,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_t record;v_d record;v_l record;
BEGIN
 IF length(trim(p_motivo))<5 THEN RAISE EXCEPTION 'Motivo obligatorio';END IF;SELECT * INTO v_t FROM inventario.transferencia WHERE id=p_transferencia_id AND estado IN('BORRADOR','ENVIADA') FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Transferencia no cancelable';END IF;
 IF v_t.estado='ENVIADA' THEN FOR v_d IN SELECT * FROM inventario.transferencia_detalle WHERE transferencia_id=p_transferencia_id LOOP IF EXISTS(SELECT 1 FROM inventario.transferencia_detalle_lote WHERE transferencia_detalle_id=v_d.id) THEN FOR v_l IN SELECT * FROM inventario.transferencia_detalle_lote WHERE transferencia_detalle_id=v_d.id LOOP PERFORM inventario.fn_registrar_movimiento(v_t.almacen_origen_id,v_d.producto_id,v_l.lote_id,'TRANSFERENCIA','E',v_l.cantidad_enviada,0,'TRANSFERENCIA_CANCELADA',p_transferencia_id,v_d.id,p_motivo,p_usuario_id,p_request_id);END LOOP;ELSE PERFORM inventario.fn_registrar_movimiento(v_t.almacen_origen_id,v_d.producto_id,NULL,'TRANSFERENCIA','E',v_d.cantidad_enviada,0,'TRANSFERENCIA_CANCELADA',p_transferencia_id,v_d.id,p_motivo,p_usuario_id,p_request_id);END IF;END LOOP;END IF;
 UPDATE inventario.transferencia SET estado='CANCELADA',observacion=concat_ws(' | ',observacion,p_motivo) WHERE id=p_transferencia_id;
END $$;

CREATE OR REPLACE VIEW reportes.v_mercaderia_transito AS
SELECT t.uuid,t.numero,t.sucursal_origen_id,t.sucursal_destino_id,t.fecha_envio,t.fecha_entrega_estimada,
 CURRENT_DATE-t.fecha_envio::date AS dias_transito,t.fecha_entrega_estimada<CURRENT_DATE AS atrasada,
 so.nombre AS sucursal_origen,ao.nombre AS almacen_origen,sd.nombre AS sucursal_destino,ad.nombre AS almacen_destino,
 p.sku,p.nombre AS producto,d.cantidad_enviada-d.cantidad_recibida AS cantidad_pendiente,d.costo_unitario,
 round((d.cantidad_enviada-d.cantidad_recibida)*d.costo_unitario,2) AS valor,
 COALESCE((SELECT string_agg(l.numero_lote,', ' ORDER BY l.fecha_vencimiento NULLS LAST,l.id) FROM inventario.transferencia_detalle_lote dl JOIN inventario.lote l ON l.id=dl.lote_id WHERE dl.transferencia_detalle_id=d.id),'') AS lotes
FROM inventario.transferencia t JOIN inventario.transferencia_detalle d ON d.transferencia_id=t.id JOIN maestros.producto p ON p.id=d.producto_id
JOIN inventario.almacen ao ON ao.id=t.almacen_origen_id JOIN inventario.almacen ad ON ad.id=t.almacen_destino_id
JOIN configuracion.sucursal so ON so.id=t.sucursal_origen_id JOIN configuracion.sucursal sd ON sd.id=t.sucursal_destino_id
WHERE t.estado IN('ENVIADA','RECIBIDA_PARCIAL') AND d.cantidad_recibida<d.cantidad_enviada;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES('TRANSFERENCIAS.VER','INVENTARIO','VER_TRANSFERENCIAS','Consultar transferencias'),('TRANSFERENCIAS.CREAR','INVENTARIO','CREAR_TRANSFERENCIA','Crear y enviar transferencias'),('TRANSFERENCIAS.RECIBIR','INVENTARIO','RECIBIR_TRANSFERENCIA','Recibir transferencias'),('TRANSFERENCIAS.CANCELAR','INVENTARIO','CANCELAR_TRANSFERENCIA','Cancelar transferencias') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' AND p.codigo LIKE 'TRANSFERENCIAS.%' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ALMACENERO' AND p.codigo LIKE 'TRANSFERENCIAS.%' ON CONFLICT DO NOTHING;
COMMIT;
