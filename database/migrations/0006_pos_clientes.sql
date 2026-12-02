BEGIN;

CREATE OR REPLACE FUNCTION maestros.sp_guardar_cliente(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_persona bigint; v_cliente bigint; v_tipo varchar(2):=p_datos->>'tipo_documento_codigo'; v_numero text:=NULLIF(p_datos->>'numero_documento','');
BEGIN
 IF v_tipo='1' AND NOT maestros.fn_validar_dni(v_numero) THEN RAISE EXCEPTION 'DNI inválido'; END IF;
 IF v_tipo='6' AND NOT maestros.fn_validar_ruc(v_numero) THEN RAISE EXCEPTION 'RUC inválido'; END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO maestros.persona(tipo_persona,tipo_documento_codigo,numero_documento,nombres,apellido_paterno,apellido_materno,razon_social,direccion,telefono,email,creado_por)
  VALUES(CASE WHEN v_tipo='6' THEN 'JURIDICA' ELSE 'NATURAL' END,v_tipo,v_numero,p_datos->>'nombres',p_datos->>'apellido_paterno',p_datos->>'apellido_materno',p_datos->>'razon_social',p_datos->>'direccion',p_datos->>'telefono',NULLIF(p_datos->>'email','')::citext,p_usuario_id) RETURNING id INTO v_persona;
  INSERT INTO maestros.cliente(codigo,persona_id,limite_credito,dias_credito) VALUES(upper(p_datos->>'codigo'),v_persona,COALESCE((p_datos->>'limite_credito')::numeric,0),COALESCE((p_datos->>'dias_credito')::smallint,0)) RETURNING id INTO v_cliente;
 ELSE
  v_cliente=(p_datos->>'id')::bigint; SELECT persona_id INTO v_persona FROM maestros.cliente WHERE id=v_cliente FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Cliente inexistente'; END IF;
  UPDATE maestros.persona SET tipo_persona=CASE WHEN v_tipo='6' THEN 'JURIDICA' ELSE 'NATURAL' END,tipo_documento_codigo=v_tipo,numero_documento=v_numero,nombres=p_datos->>'nombres',apellido_paterno=p_datos->>'apellido_paterno',apellido_materno=p_datos->>'apellido_materno',razon_social=p_datos->>'razon_social',direccion=p_datos->>'direccion',telefono=p_datos->>'telefono',email=NULLIF(p_datos->>'email','')::citext WHERE id=v_persona;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'maestros','cliente','GUARDAR',v_cliente::text,p_datos,p_request_id); RETURN v_cliente;
END $$;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('CLIENTES.VER','CLIENTES','VER','Consultar clientes'),('CLIENTES.CREAR','CLIENTES','CREAR','Crear clientes') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN ('CLIENTES.VER','CLIENTES.CREAR') WHERE r.codigo='CAJERO' ON CONFLICT DO NOTHING;

COMMIT;
