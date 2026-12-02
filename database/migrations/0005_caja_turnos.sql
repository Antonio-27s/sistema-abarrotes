BEGIN;

CREATE OR REPLACE FUNCTION ventas.sp_guardar_caja(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NULLIF(trim(p_datos->>'codigo'),'') IS NULL OR NULLIF(trim(p_datos->>'nombre'),'') IS NULL THEN RAISE EXCEPTION 'Código y nombre son obligatorios'; END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO ventas.caja(codigo,sucursal_id,nombre) VALUES(upper(p_datos->>'codigo'),(p_datos->>'sucursal_id')::bigint,p_datos->>'nombre') RETURNING id INTO v_id;
 ELSE
  v_id=(p_datos->>'id')::bigint;
  UPDATE ventas.caja SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Caja inexistente'; END IF;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'ventas','caja','GUARDAR',v_id::text,p_datos,p_request_id);
 RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION ventas.sp_registrar_movimiento_caja(p_turno_id bigint,p_tipo varchar,p_concepto varchar,p_importe numeric,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF p_tipo NOT IN ('INGRESO','EGRESO') THEN RAISE EXCEPTION 'Tipo de movimiento inválido'; END IF;
 IF p_importe<=0 OR NULLIF(trim(p_concepto),'') IS NULL THEN RAISE EXCEPTION 'Concepto e importe válido son obligatorios'; END IF;
 PERFORM 1 FROM ventas.turno_caja WHERE id=p_turno_id AND estado='ABIERTO' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'El turno no existe o está cerrado'; END IF;
 INSERT INTO ventas.movimiento_caja(turno_caja_id,tipo,concepto,importe,usuario_id,request_id) VALUES(p_turno_id,p_tipo,p_concepto,p_importe,p_usuario_id,p_request_id) RETURNING id INTO v_id;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'ventas','movimiento_caja','CREAR',v_id::text,jsonb_build_object('turno_id',p_turno_id,'tipo',p_tipo,'importe',p_importe),p_request_id);
 RETURN v_id;
END $$;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('CAJA.VER','CAJA','VER','Consultar cajas y turnos'),('CAJA.CONFIGURAR','CAJA','CONFIGURAR','Administrar cajas'),('CAJA.MOVIMIENTO','CAJA','MOVIMIENTO','Registrar ingresos y egresos')
ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN ('CAJA.VER','CAJA.MOVIMIENTO') WHERE r.codigo='CAJERO' ON CONFLICT DO NOTHING;

COMMIT;
