BEGIN;

CREATE OR REPLACE FUNCTION configuracion.sp_guardar_empresa(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NOT maestros.fn_validar_ruc(p_datos->>'ruc') THEN RAISE EXCEPTION 'RUC inválido' USING ERRCODE='P0001'; END IF;
 IF NULLIF(trim(p_datos->>'razon_social'),'') IS NULL THEN RAISE EXCEPTION 'Razón social obligatoria'; END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO configuracion.empresa(codigo,ruc,razon_social,nombre_comercial,direccion_fiscal,ubigeo,telefono,email,porcentaje_igv,precios_incluyen_igv)
  VALUES(upper(p_datos->>'codigo'),p_datos->>'ruc',p_datos->>'razon_social',p_datos->>'nombre_comercial',p_datos->>'direccion_fiscal',NULLIF(p_datos->>'ubigeo',''),p_datos->>'telefono',NULLIF(p_datos->>'email','')::citext,COALESCE((p_datos->>'porcentaje_igv')::numeric,18),COALESCE((p_datos->>'precios_incluyen_igv')::boolean,true)) RETURNING id INTO v_id;
 ELSE
  v_id:=(p_datos->>'id')::bigint;
  UPDATE configuracion.empresa SET codigo=upper(p_datos->>'codigo'),ruc=p_datos->>'ruc',razon_social=p_datos->>'razon_social',nombre_comercial=p_datos->>'nombre_comercial',direccion_fiscal=p_datos->>'direccion_fiscal',ubigeo=NULLIF(p_datos->>'ubigeo',''),telefono=p_datos->>'telefono',email=NULLIF(p_datos->>'email','')::citext,porcentaje_igv=COALESCE((p_datos->>'porcentaje_igv')::numeric,porcentaje_igv),precios_incluyen_igv=COALESCE((p_datos->>'precios_incluyen_igv')::boolean,precios_incluyen_igv) WHERE id=v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Empresa inexistente'; END IF;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'configuracion','empresa','GUARDAR',v_id::text,p_datos,p_request_id);
 RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION configuracion.sp_guardar_sucursal(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
 IF NULLIF(trim(p_datos->>'nombre'),'') IS NULL THEN RAISE EXCEPTION 'Nombre de sucursal obligatorio'; END IF;
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO configuracion.sucursal(empresa_id,codigo,nombre,direccion,ubigeo,es_principal)
  VALUES((p_datos->>'empresa_id')::bigint,upper(p_datos->>'codigo'),p_datos->>'nombre',p_datos->>'direccion',NULLIF(p_datos->>'ubigeo',''),COALESCE((p_datos->>'es_principal')::boolean,false)) RETURNING id INTO v_id;
 ELSE
  v_id:=(p_datos->>'id')::bigint;
  UPDATE configuracion.sucursal SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',direccion=p_datos->>'direccion',ubigeo=NULLIF(p_datos->>'ubigeo',''),es_principal=COALESCE((p_datos->>'es_principal')::boolean,es_principal),activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sucursal inexistente'; END IF;
 END IF;
 IF COALESCE((p_datos->>'es_principal')::boolean,false) THEN UPDATE configuracion.sucursal SET es_principal=false WHERE empresa_id=(SELECT empresa_id FROM configuracion.sucursal WHERE id=v_id) AND id<>v_id; END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'configuracion','sucursal','GUARDAR',v_id::text,p_datos,p_request_id);
 RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION seguridad.sp_crear_usuario(p_datos jsonb,p_password_hash text,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint; v_role bigint;
BEGIN
 IF length(p_password_hash)<40 THEN RAISE EXCEPTION 'Hash de contraseña inválido'; END IF;
 INSERT INTO seguridad.usuario(username,email,password_hash,nombre)
 VALUES((p_datos->>'username')::citext,NULLIF(p_datos->>'email','')::citext,p_password_hash,p_datos->>'nombre') RETURNING id INTO v_id;
 IF p_datos ? 'rol_id' AND p_datos ? 'sucursal_id' THEN
  v_role:=(p_datos->>'rol_id')::bigint;
  INSERT INTO seguridad.usuario_rol(usuario_id,rol_id,sucursal_id) VALUES(v_id,v_role,(p_datos->>'sucursal_id')::bigint);
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'seguridad','usuario','CREAR',v_id::text,p_datos-'password',p_request_id);
 RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION seguridad.sp_cambiar_estado_usuario(p_objetivo_id bigint,p_activo boolean,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_objetivo_id=p_usuario_id AND NOT p_activo THEN RAISE EXCEPTION 'No puede desactivar su propio usuario'; END IF;
 UPDATE seguridad.usuario SET activo=p_activo,bloqueado_hasta=NULL,intentos_fallidos=0 WHERE id=p_objetivo_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Usuario inexistente'; END IF;
 IF NOT p_activo THEN UPDATE seguridad.sesion SET revocado_en=clock_timestamp() WHERE usuario_id=p_objetivo_id AND revocado_en IS NULL; END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'seguridad','usuario','CAMBIAR_ESTADO',p_objetivo_id::text,jsonb_build_object('activo',p_activo),p_request_id);
END $$;

CREATE OR REPLACE FUNCTION seguridad.sp_asignar_rol(p_objetivo_id bigint,p_rol_id bigint,p_sucursal_id bigint,p_asignar boolean,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF p_asignar THEN INSERT INTO seguridad.usuario_rol(usuario_id,rol_id,sucursal_id) VALUES(p_objetivo_id,p_rol_id,p_sucursal_id) ON CONFLICT DO NOTHING;
 ELSE DELETE FROM seguridad.usuario_rol WHERE usuario_id=p_objetivo_id AND rol_id=p_rol_id AND sucursal_id=p_sucursal_id; END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'seguridad','usuario_rol',CASE WHEN p_asignar THEN 'ASIGNAR' ELSE 'RETIRAR' END,p_objetivo_id::text,jsonb_build_object('rol_id',p_rol_id,'sucursal_id',p_sucursal_id),p_request_id);
END $$;

CREATE OR REPLACE FUNCTION seguridad.sp_guardar_rol(p_datos jsonb,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint; v_permiso bigint;
BEGIN
 IF NULLIF(p_datos->>'id','') IS NULL THEN
  INSERT INTO seguridad.rol(codigo,nombre) VALUES(upper(p_datos->>'codigo'),p_datos->>'nombre') RETURNING id INTO v_id;
 ELSE
  v_id:=(p_datos->>'id')::bigint; UPDATE seguridad.rol SET codigo=upper(p_datos->>'codigo'),nombre=p_datos->>'nombre',activo=COALESCE((p_datos->>'activo')::boolean,activo) WHERE id=v_id;
 END IF;
 IF p_datos ? 'permisos' THEN
  DELETE FROM seguridad.rol_permiso WHERE rol_id=v_id;
  FOR v_permiso IN SELECT value::bigint FROM jsonb_array_elements_text(p_datos->'permisos') LOOP INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) VALUES(v_id,v_permiso); END LOOP;
 END IF;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'seguridad','rol','GUARDAR',v_id::text,p_datos,p_request_id);
 RETURN v_id;
END $$;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('CONFIGURACION.VER','CONFIGURACION','VER','Consultar configuración'),
('CONFIGURACION.EDITAR','CONFIGURACION','EDITAR','Editar empresa y sucursales'),
('USUARIOS.VER','SEGURIDAD','VER','Consultar usuarios y roles'),
('USUARIOS.CREAR','SEGURIDAD','CREAR','Crear usuarios'),
('USUARIOS.EDITAR','SEGURIDAD','EDITAR','Cambiar estado y roles'),
('ROLES.EDITAR','SEGURIDAD','EDITAR_ROLES','Administrar roles y permisos')
ON CONFLICT (codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id)
SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN'
ON CONFLICT DO NOTHING;

COMMIT;
