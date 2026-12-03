-- =============================================================================
-- SISTEMA DE VENTAS E INVENTARIO DE ABARROTES - BASE DE DATOS V1
-- PostgreSQL 16+
-- Zona horaria operativa: America/Lima | Moneda: PEN
-- Ejecutar con un rol propietario de la base de datos.
-- =============================================================================

BEGIN;

SET TIME ZONE 'America/Lima';
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE SCHEMA IF NOT EXISTS configuracion;
CREATE SCHEMA IF NOT EXISTS seguridad;
CREATE SCHEMA IF NOT EXISTS maestros;
CREATE SCHEMA IF NOT EXISTS inventario;
CREATE SCHEMA IF NOT EXISTS compras;
CREATE SCHEMA IF NOT EXISTS ventas;
CREATE SCHEMA IF NOT EXISTS reportes;

-- =============================================================================
-- DOMINIOS Y FUNCIONES COMUNES
-- =============================================================================

CREATE DOMAIN maestros.d_importe AS numeric(14,2);
CREATE DOMAIN maestros.d_cantidad AS numeric(14,3);
CREATE DOMAIN maestros.d_costo AS numeric(14,6);
CREATE DOMAIN maestros.d_porcentaje AS numeric(7,4);

CREATE OR REPLACE FUNCTION maestros.fn_actualizar_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.actualizado_en := clock_timestamp();
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION maestros.fn_validar_dni(p_dni text)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT p_dni ~ '^[0-9]{8}$'
$$;

CREATE OR REPLACE FUNCTION maestros.fn_validar_ruc(p_ruc text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
DECLARE
  v_suma integer := 0;
  v_factores integer[] := ARRAY[5,4,3,2,7,6,5,4,3,2];
  v_dv integer;
  i integer;
BEGIN
  IF p_ruc IS NULL OR p_ruc !~ '^(10|15|17|20)[0-9]{9}$' THEN RETURN false; END IF;
  FOR i IN 1..10 LOOP
    v_suma := v_suma + substring(p_ruc, i, 1)::integer * v_factores[i];
  END LOOP;
  v_dv := 11 - (v_suma % 11);
  IF v_dv = 10 THEN v_dv := 0; ELSIF v_dv = 11 THEN v_dv := 1; END IF;
  RETURN v_dv = right(p_ruc, 1)::integer;
END $$;

-- =============================================================================
-- CATÁLOGOS
-- =============================================================================

CREATE TABLE maestros.moneda (
  codigo char(3) PRIMARY KEY,
  nombre varchar(50) NOT NULL,
  simbolo varchar(5) NOT NULL,
  decimales smallint NOT NULL DEFAULT 2 CHECK (decimales BETWEEN 0 AND 6),
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.tipo_documento_identidad (
  codigo varchar(2) PRIMARY KEY,
  nombre varchar(50) NOT NULL,
  longitud smallint,
  patron varchar(150),
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.unidad_medida (
  codigo varchar(3) PRIMARY KEY,
  nombre varchar(80) NOT NULL,
  simbolo varchar(15),
  permite_decimales boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.tipo_afectacion_igv (
  codigo varchar(2) PRIMARY KEY,
  nombre varchar(120) NOT NULL,
  categoria varchar(15) NOT NULL CHECK (categoria IN ('GRAVADO','EXONERADO','INAFECTO','EXPORTACION')),
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.metodo_pago (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  nombre varchar(80) NOT NULL,
  tipo varchar(20) NOT NULL CHECK (tipo IN ('EFECTIVO','TARJETA','BILLETERA','TRANSFERENCIA','DEPOSITO','CREDITO')),
  requiere_referencia boolean NOT NULL DEFAULT false,
  afecta_caja boolean NOT NULL DEFAULT true,
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE ventas.tipo_comprobante (
  codigo varchar(2) PRIMARY KEY,
  nombre varchar(100) NOT NULL,
  es_electronico boolean NOT NULL DEFAULT true,
  requiere_referencia boolean NOT NULL DEFAULT false,
  requiere_ruc boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true
);

-- =============================================================================
-- CONFIGURACIÓN
-- =============================================================================

CREATE TABLE configuracion.empresa (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL UNIQUE,
  ruc varchar(11) NOT NULL UNIQUE CHECK (maestros.fn_validar_ruc(ruc)),
  razon_social varchar(200) NOT NULL,
  nombre_comercial varchar(200),
  direccion_fiscal varchar(300),
  ubigeo varchar(6) CHECK (ubigeo IS NULL OR ubigeo ~ '^[0-9]{6}$'),
  telefono varchar(30),
  email citext,
  moneda_codigo char(3) NOT NULL DEFAULT 'PEN' REFERENCES maestros.moneda(codigo),
  porcentaje_igv maestros.d_porcentaje NOT NULL DEFAULT 18.0000 CHECK (porcentaje_igv >= 0),
  precios_incluyen_igv boolean NOT NULL DEFAULT true,
  zona_horaria varchar(50) NOT NULL DEFAULT 'America/Lima',
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE configuracion.sucursal (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id bigint NOT NULL REFERENCES configuracion.empresa(id),
  codigo varchar(10) NOT NULL,
  nombre varchar(120) NOT NULL,
  direccion varchar(300),
  ubigeo varchar(6) CHECK (ubigeo IS NULL OR ubigeo ~ '^[0-9]{6}$'),
  es_principal boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (empresa_id, codigo)
);

CREATE TABLE configuracion.serie_comprobante (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sucursal_id bigint NOT NULL REFERENCES configuracion.sucursal(id),
  tipo_comprobante_codigo varchar(2) NOT NULL REFERENCES ventas.tipo_comprobante(codigo),
  serie varchar(4) NOT NULL CHECK (serie ~ '^[A-Z0-9]{1,4}$'),
  ultimo_numero bigint NOT NULL DEFAULT 0 CHECK (ultimo_numero >= 0),
  longitud_numero smallint NOT NULL DEFAULT 8 CHECK (longitud_numero BETWEEN 1 AND 12),
  activo boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 0,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (sucursal_id, tipo_comprobante_codigo, serie)
);

-- =============================================================================
-- SEGURIDAD
-- =============================================================================

CREATE TABLE seguridad.usuario (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  username citext NOT NULL UNIQUE,
  email citext UNIQUE,
  password_hash text NOT NULL,
  nombre varchar(160) NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  intentos_fallidos smallint NOT NULL DEFAULT 0 CHECK (intentos_fallidos >= 0),
  bloqueado_hasta timestamptz,
  ultimo_acceso timestamptz,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE seguridad.rol (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(40) NOT NULL UNIQUE,
  nombre varchar(100) NOT NULL,
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE seguridad.permiso (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(80) NOT NULL UNIQUE,
  modulo varchar(40) NOT NULL,
  accion varchar(40) NOT NULL,
  descripcion varchar(200)
);

CREATE TABLE seguridad.usuario_rol (
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id) ON DELETE CASCADE,
  rol_id bigint NOT NULL REFERENCES seguridad.rol(id) ON DELETE CASCADE,
  sucursal_id bigint NOT NULL REFERENCES configuracion.sucursal(id) ON DELETE CASCADE,
  PRIMARY KEY (usuario_id, rol_id, sucursal_id)
);

CREATE TABLE seguridad.rol_permiso (
  rol_id bigint NOT NULL REFERENCES seguridad.rol(id) ON DELETE CASCADE,
  permiso_id bigint NOT NULL REFERENCES seguridad.permiso(id) ON DELETE CASCADE,
  PRIMARY KEY (rol_id, permiso_id)
);

CREATE TABLE seguridad.sesion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip inet,
  user_agent text,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  expira_en timestamptz NOT NULL,
  revocado_en timestamptz,
  CHECK (expira_en > creado_en)
);

CREATE TABLE seguridad.auditoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint REFERENCES seguridad.usuario(id),
  fecha timestamptz NOT NULL DEFAULT clock_timestamp(),
  esquema varchar(63) NOT NULL,
  tabla varchar(63) NOT NULL,
  operacion varchar(20) NOT NULL,
  entidad_id text,
  datos_anteriores jsonb,
  datos_nuevos jsonb,
  ip inet,
  request_id uuid
);
CREATE INDEX ix_auditoria_entidad ON seguridad.auditoria(esquema, tabla, entidad_id);
CREATE INDEX ix_auditoria_fecha ON seguridad.auditoria(fecha);

-- =============================================================================
-- PERSONAS, CLIENTES Y PROVEEDORES
-- =============================================================================

CREATE TABLE maestros.persona (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  tipo_persona varchar(10) NOT NULL CHECK (tipo_persona IN ('NATURAL','JURIDICA')),
  tipo_documento_codigo varchar(2) REFERENCES maestros.tipo_documento_identidad(codigo),
  numero_documento varchar(20),
  nombres varchar(100),
  apellido_paterno varchar(80),
  apellido_materno varchar(80),
  razon_social varchar(200),
  nombre_comercial varchar(200),
  direccion varchar(300),
  ubigeo varchar(6) CHECK (ubigeo IS NULL OR ubigeo ~ '^[0-9]{6}$'),
  telefono varchar(30),
  email citext,
  activo boolean NOT NULL DEFAULT true,
  creado_por bigint REFERENCES seguridad.usuario(id),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((tipo_persona='NATURAL' AND nombres IS NOT NULL) OR (tipo_persona='JURIDICA' AND razon_social IS NOT NULL)),
  CHECK (tipo_documento_codigo <> '1' OR maestros.fn_validar_dni(numero_documento)),
  CHECK (tipo_documento_codigo <> '6' OR maestros.fn_validar_ruc(numero_documento))
);
CREATE UNIQUE INDEX uq_persona_documento ON maestros.persona(tipo_documento_codigo, numero_documento)
WHERE numero_documento IS NOT NULL;

CREATE TABLE maestros.cliente (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  persona_id bigint NOT NULL UNIQUE REFERENCES maestros.persona(id),
  limite_credito maestros.d_importe NOT NULL DEFAULT 0 CHECK (limite_credito >= 0),
  dias_credito smallint NOT NULL DEFAULT 0 CHECK (dias_credito >= 0),
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.proveedor (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  persona_id bigint NOT NULL UNIQUE REFERENCES maestros.persona(id),
  contacto varchar(160),
  telefono_contacto varchar(30),
  dias_credito smallint NOT NULL DEFAULT 0 CHECK (dias_credito >= 0),
  activo boolean NOT NULL DEFAULT true
);

-- =============================================================================
-- PRODUCTOS
-- =============================================================================

CREATE TABLE maestros.categoria_producto (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  nombre varchar(120) NOT NULL,
  categoria_padre_id bigint REFERENCES maestros.categoria_producto(id),
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.marca (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  nombre varchar(100) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.producto (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  sku varchar(40) NOT NULL UNIQUE,
  codigo_barras varchar(50) UNIQUE,
  nombre varchar(200) NOT NULL,
  descripcion text,
  categoria_id bigint REFERENCES maestros.categoria_producto(id),
  marca_id bigint REFERENCES maestros.marca(id),
  unidad_medida_codigo varchar(3) NOT NULL REFERENCES maestros.unidad_medida(codigo),
  tipo_afectacion_igv_codigo varchar(2) NOT NULL DEFAULT '10' REFERENCES maestros.tipo_afectacion_igv(codigo),
  controla_stock boolean NOT NULL DEFAULT true,
  controla_lote boolean NOT NULL DEFAULT false,
  controla_vencimiento boolean NOT NULL DEFAULT false,
  stock_minimo maestros.d_cantidad NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  precio_compra_referencia maestros.d_costo NOT NULL DEFAULT 0 CHECK (precio_compra_referencia >= 0),
  precio_venta maestros.d_importe NOT NULL DEFAULT 0 CHECK (precio_venta >= 0),
  precio_incluye_igv boolean NOT NULL DEFAULT true,
  activo boolean NOT NULL DEFAULT true,
  creado_por bigint REFERENCES seguridad.usuario(id),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (NOT controla_vencimiento OR controla_lote)
);

CREATE TABLE maestros.producto_presentacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  codigo varchar(30) NOT NULL,
  nombre varchar(100) NOT NULL,
  codigo_barras varchar(50) UNIQUE,
  factor_conversion numeric(14,6) NOT NULL CHECK (factor_conversion > 0),
  precio_venta maestros.d_importe CHECK (precio_venta IS NULL OR precio_venta >= 0),
  activo boolean NOT NULL DEFAULT true,
  UNIQUE (producto_id, codigo)
);

CREATE TABLE maestros.lista_precio (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(30) NOT NULL UNIQUE,
  nombre varchar(100) NOT NULL,
  es_predeterminada boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true
);

CREATE TABLE maestros.lista_precio_detalle (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lista_precio_id bigint NOT NULL REFERENCES maestros.lista_precio(id) ON DELETE CASCADE,
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  presentacion_id bigint REFERENCES maestros.producto_presentacion(id),
  precio maestros.d_importe NOT NULL CHECK (precio >= 0),
  UNIQUE NULLS NOT DISTINCT (lista_precio_id, producto_id, presentacion_id)
);

-- =============================================================================
-- INVENTARIO
-- =============================================================================

CREATE TABLE inventario.almacen (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL,
  sucursal_id bigint NOT NULL REFERENCES configuracion.sucursal(id),
  nombre varchar(100) NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  UNIQUE (sucursal_id, codigo)
);

CREATE TABLE inventario.existencia (
  almacen_id bigint NOT NULL REFERENCES inventario.almacen(id),
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  stock_actual maestros.d_cantidad NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
  stock_reservado maestros.d_cantidad NOT NULL DEFAULT 0 CHECK (stock_reservado >= 0 AND stock_reservado <= stock_actual),
  costo_promedio maestros.d_costo NOT NULL DEFAULT 0 CHECK (costo_promedio >= 0),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (almacen_id, producto_id)
);

CREATE TABLE inventario.lote (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  numero_lote varchar(60) NOT NULL,
  fecha_fabricacion date,
  fecha_vencimiento date,
  activo boolean NOT NULL DEFAULT true,
  UNIQUE (producto_id, numero_lote),
  CHECK (fecha_vencimiento IS NULL OR fecha_fabricacion IS NULL OR fecha_vencimiento >= fecha_fabricacion)
);

CREATE TABLE inventario.movimiento (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  fecha timestamptz NOT NULL DEFAULT clock_timestamp(),
  almacen_id bigint NOT NULL REFERENCES inventario.almacen(id),
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  lote_id bigint REFERENCES inventario.lote(id),
  tipo_movimiento varchar(30) NOT NULL CHECK (tipo_movimiento IN ('COMPRA','VENTA','DEVOLUCION_COMPRA','DEVOLUCION_VENTA','AJUSTE','TRANSFERENCIA','MERMA','INICIAL')),
  naturaleza char(1) NOT NULL CHECK (naturaleza IN ('E','S')),
  cantidad maestros.d_cantidad NOT NULL CHECK (cantidad > 0),
  costo_unitario maestros.d_costo NOT NULL DEFAULT 0 CHECK (costo_unitario >= 0),
  saldo_cantidad maestros.d_cantidad NOT NULL CHECK (saldo_cantidad >= 0),
  saldo_costo maestros.d_costo NOT NULL CHECK (saldo_costo >= 0),
  origen_tipo varchar(30),
  origen_id bigint,
  detalle_id bigint,
  motivo text,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  request_id uuid NOT NULL
);
CREATE INDEX ix_movimiento_kardex ON inventario.movimiento(almacen_id, producto_id, fecha, id);
CREATE UNIQUE INDEX uq_movimiento_idempotencia ON inventario.movimiento(request_id, producto_id, almacen_id, naturaleza, COALESCE(detalle_id,0));

-- =============================================================================
-- CAJAS Y VENTAS
-- =============================================================================

CREATE TABLE ventas.caja (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(20) NOT NULL,
  sucursal_id bigint NOT NULL REFERENCES configuracion.sucursal(id),
  nombre varchar(100) NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  UNIQUE (sucursal_id, codigo)
);

CREATE TABLE ventas.turno_caja (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  caja_id bigint NOT NULL REFERENCES ventas.caja(id),
  usuario_apertura_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  fecha_apertura timestamptz NOT NULL DEFAULT clock_timestamp(),
  monto_apertura maestros.d_importe NOT NULL DEFAULT 0 CHECK (monto_apertura >= 0),
  fecha_cierre timestamptz,
  usuario_cierre_id bigint REFERENCES seguridad.usuario(id),
  monto_esperado maestros.d_importe,
  monto_contado maestros.d_importe,
  diferencia maestros.d_importe,
  estado varchar(10) NOT NULL DEFAULT 'ABIERTO' CHECK (estado IN ('ABIERTO','CERRADO')),
  CHECK ((estado='ABIERTO' AND fecha_cierre IS NULL) OR (estado='CERRADO' AND fecha_cierre IS NOT NULL))
);
CREATE UNIQUE INDEX uq_turno_abierto_caja ON ventas.turno_caja(caja_id) WHERE estado='ABIERTO';

CREATE TABLE ventas.venta (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  sucursal_id bigint NOT NULL REFERENCES configuracion.sucursal(id),
  almacen_id bigint NOT NULL REFERENCES inventario.almacen(id),
  turno_caja_id bigint REFERENCES ventas.turno_caja(id),
  cliente_id bigint REFERENCES maestros.cliente(id),
  fecha_emision timestamptz NOT NULL DEFAULT clock_timestamp(),
  moneda_codigo char(3) NOT NULL DEFAULT 'PEN' REFERENCES maestros.moneda(codigo),
  estado varchar(10) NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR','EMITIDA','ANULADA')),
  subtotal_gravado maestros.d_importe NOT NULL DEFAULT 0,
  subtotal_exonerado maestros.d_importe NOT NULL DEFAULT 0,
  subtotal_inafecto maestros.d_importe NOT NULL DEFAULT 0,
  descuento_total maestros.d_importe NOT NULL DEFAULT 0,
  igv_total maestros.d_importe NOT NULL DEFAULT 0,
  importe_total maestros.d_importe NOT NULL DEFAULT 0,
  saldo_pendiente maestros.d_importe NOT NULL DEFAULT 0,
  observacion text,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  request_id uuid NOT NULL UNIQUE,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (subtotal_gravado >= 0 AND subtotal_exonerado >= 0 AND subtotal_inafecto >= 0 AND descuento_total >= 0 AND igv_total >= 0 AND importe_total >= 0 AND saldo_pendiente >= 0)
);

CREATE TABLE ventas.venta_detalle (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  venta_id bigint NOT NULL REFERENCES ventas.venta(id) ON DELETE RESTRICT,
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  presentacion_id bigint REFERENCES maestros.producto_presentacion(id),
  descripcion varchar(250) NOT NULL,
  cantidad maestros.d_cantidad NOT NULL CHECK (cantidad > 0),
  factor_conversion numeric(14,6) NOT NULL DEFAULT 1 CHECK (factor_conversion > 0),
  cantidad_base maestros.d_cantidad NOT NULL CHECK (cantidad_base > 0),
  precio_unitario maestros.d_costo NOT NULL CHECK (precio_unitario >= 0),
  precio_incluye_igv boolean NOT NULL,
  descuento maestros.d_importe NOT NULL DEFAULT 0 CHECK (descuento >= 0),
  tipo_afectacion_igv_codigo varchar(2) NOT NULL REFERENCES maestros.tipo_afectacion_igv(codigo),
  tasa_igv maestros.d_porcentaje NOT NULL DEFAULT 0 CHECK (tasa_igv >= 0),
  valor_venta maestros.d_importe NOT NULL CHECK (valor_venta >= 0),
  igv maestros.d_importe NOT NULL CHECK (igv >= 0),
  importe_total maestros.d_importe NOT NULL CHECK (importe_total >= 0),
  costo_unitario maestros.d_costo NOT NULL DEFAULT 0 CHECK (costo_unitario >= 0)
);

CREATE TABLE ventas.comprobante (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  venta_id bigint NOT NULL REFERENCES ventas.venta(id),
  tipo_comprobante_codigo varchar(2) NOT NULL REFERENCES ventas.tipo_comprobante(codigo),
  serie varchar(4) NOT NULL,
  numero bigint NOT NULL CHECK (numero > 0),
  fecha_emision timestamptz NOT NULL DEFAULT clock_timestamp(),
  cliente_tipo_documento varchar(2),
  cliente_numero_documento varchar(20),
  cliente_nombre varchar(200) NOT NULL,
  cliente_direccion varchar(300),
  estado varchar(10) NOT NULL DEFAULT 'EMITIDO' CHECK (estado IN ('EMITIDO','ANULADO','ACEPTADO','RECHAZADO')),
  comprobante_referencia_id bigint REFERENCES ventas.comprobante(id),
  motivo_nota_codigo varchar(3),
  motivo_nota_texto varchar(250),
  UNIQUE (tipo_comprobante_codigo, serie, numero)
);
CREATE UNIQUE INDEX uq_comprobante_venta_principal ON ventas.comprobante(venta_id) WHERE tipo_comprobante_codigo IN ('01','03','NV');

CREATE TABLE ventas.pago (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  venta_id bigint NOT NULL REFERENCES ventas.venta(id),
  metodo_pago_id bigint NOT NULL REFERENCES maestros.metodo_pago(id),
  fecha timestamptz NOT NULL DEFAULT clock_timestamp(),
  moneda_codigo char(3) NOT NULL DEFAULT 'PEN' REFERENCES maestros.moneda(codigo),
  importe maestros.d_importe NOT NULL CHECK (importe > 0),
  referencia varchar(100),
  entidad_financiera varchar(100),
  ultimos_4_digitos char(4) CHECK (ultimos_4_digitos IS NULL OR ultimos_4_digitos ~ '^[0-9]{4}$'),
  estado varchar(10) NOT NULL DEFAULT 'REGISTRADO' CHECK (estado IN ('REGISTRADO','ANULADO')),
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  request_id uuid NOT NULL UNIQUE
);

CREATE TABLE ventas.movimiento_caja (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  turno_caja_id bigint NOT NULL REFERENCES ventas.turno_caja(id),
  tipo varchar(10) NOT NULL CHECK (tipo IN ('INGRESO','EGRESO')),
  concepto varchar(200) NOT NULL,
  importe maestros.d_importe NOT NULL CHECK (importe > 0),
  pago_id bigint REFERENCES ventas.pago(id),
  fecha timestamptz NOT NULL DEFAULT clock_timestamp(),
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  request_id uuid NOT NULL UNIQUE
);

-- =============================================================================
-- COMPRAS
-- =============================================================================

CREATE TABLE compras.compra (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uuid uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  sucursal_id bigint NOT NULL REFERENCES configuracion.sucursal(id),
  almacen_id bigint NOT NULL REFERENCES inventario.almacen(id),
  proveedor_id bigint NOT NULL REFERENCES maestros.proveedor(id),
  tipo_comprobante varchar(4) NOT NULL,
  serie varchar(10) NOT NULL,
  numero varchar(20) NOT NULL,
  fecha_emision date NOT NULL,
  fecha_registro timestamptz NOT NULL DEFAULT clock_timestamp(),
  moneda_codigo char(3) NOT NULL DEFAULT 'PEN' REFERENCES maestros.moneda(codigo),
  subtotal_gravado maestros.d_importe NOT NULL DEFAULT 0,
  subtotal_exonerado maestros.d_importe NOT NULL DEFAULT 0,
  subtotal_inafecto maestros.d_importe NOT NULL DEFAULT 0,
  descuento_total maestros.d_importe NOT NULL DEFAULT 0,
  igv_total maestros.d_importe NOT NULL DEFAULT 0,
  importe_total maestros.d_importe NOT NULL DEFAULT 0,
  saldo_pendiente maestros.d_importe NOT NULL DEFAULT 0,
  estado varchar(10) NOT NULL DEFAULT 'REGISTRADA' CHECK (estado IN ('REGISTRADA','ANULADA')),
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  request_id uuid NOT NULL UNIQUE,
  UNIQUE (proveedor_id, tipo_comprobante, serie, numero)
);

CREATE TABLE compras.compra_detalle (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  compra_id bigint NOT NULL REFERENCES compras.compra(id),
  producto_id bigint NOT NULL REFERENCES maestros.producto(id),
  lote_id bigint REFERENCES inventario.lote(id),
  cantidad maestros.d_cantidad NOT NULL CHECK (cantidad > 0),
  costo_unitario maestros.d_costo NOT NULL CHECK (costo_unitario >= 0),
  descuento maestros.d_importe NOT NULL DEFAULT 0 CHECK (descuento >= 0),
  tipo_afectacion_igv_codigo varchar(2) NOT NULL REFERENCES maestros.tipo_afectacion_igv(codigo),
  tasa_igv maestros.d_porcentaje NOT NULL DEFAULT 0,
  valor_compra maestros.d_importe NOT NULL CHECK (valor_compra >= 0),
  igv maestros.d_importe NOT NULL CHECK (igv >= 0),
  importe_total maestros.d_importe NOT NULL CHECK (importe_total >= 0)
);

CREATE TABLE compras.pago (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  compra_id bigint NOT NULL REFERENCES compras.compra(id),
  metodo_pago_id bigint NOT NULL REFERENCES maestros.metodo_pago(id),
  fecha timestamptz NOT NULL DEFAULT clock_timestamp(),
  moneda_codigo char(3) NOT NULL DEFAULT 'PEN' REFERENCES maestros.moneda(codigo),
  importe maestros.d_importe NOT NULL CHECK (importe > 0),
  referencia varchar(100),
  estado varchar(10) NOT NULL DEFAULT 'REGISTRADO' CHECK (estado IN ('REGISTRADO','ANULADO')),
  usuario_id bigint NOT NULL REFERENCES seguridad.usuario(id),
  request_id uuid NOT NULL UNIQUE
);

-- =============================================================================
-- FUNCIONES Y PROCEDIMIENTOS TRANSACCIONALES
-- =============================================================================

CREATE OR REPLACE FUNCTION seguridad.fn_tiene_permiso(p_usuario_id bigint, p_sucursal_id bigint, p_permiso varchar)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM seguridad.usuario_rol ur
    JOIN seguridad.rol r ON r.id=ur.rol_id AND r.activo
    JOIN seguridad.rol_permiso rp ON rp.rol_id=r.id
    JOIN seguridad.permiso p ON p.id=rp.permiso_id
    JOIN seguridad.usuario u ON u.id=ur.usuario_id AND u.activo
    WHERE ur.usuario_id=p_usuario_id AND ur.sucursal_id=p_sucursal_id AND p.codigo=p_permiso
  )
$$;

CREATE OR REPLACE FUNCTION ventas.fn_siguiente_correlativo(p_sucursal_id bigint, p_tipo varchar, p_serie varchar)
RETURNS TABLE(numero bigint, numero_formateado text) LANGUAGE plpgsql AS $$
DECLARE v_id bigint; v_longitud smallint;
BEGIN
  SELECT id, longitud_numero INTO v_id, v_longitud
  FROM configuracion.serie_comprobante
  WHERE sucursal_id=p_sucursal_id AND tipo_comprobante_codigo=p_tipo AND serie=upper(p_serie) AND activo
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Serie no configurada o inactiva: %-%', p_tipo, p_serie USING ERRCODE='P0001'; END IF;
  UPDATE configuracion.serie_comprobante
  SET ultimo_numero=ultimo_numero+1, version=version+1, actualizado_en=clock_timestamp()
  WHERE id=v_id RETURNING ultimo_numero INTO numero;
  numero_formateado := upper(p_serie)||'-'||lpad(numero::text,v_longitud,'0');
  RETURN NEXT;
END $$;

CREATE OR REPLACE FUNCTION inventario.fn_stock_disponible(p_almacen_id bigint, p_producto_id bigint)
RETURNS numeric LANGUAGE sql STABLE AS $$
 SELECT COALESCE(stock_actual-stock_reservado,0) FROM inventario.existencia
 WHERE almacen_id=p_almacen_id AND producto_id=p_producto_id
$$;

CREATE OR REPLACE FUNCTION inventario.fn_registrar_movimiento(
 p_almacen_id bigint, p_producto_id bigint, p_lote_id bigint,
 p_tipo varchar, p_naturaleza char, p_cantidad numeric, p_costo numeric,
 p_origen_tipo varchar, p_origen_id bigint, p_detalle_id bigint,
 p_motivo text, p_usuario_id bigint, p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_stock numeric; v_costo numeric; v_nuevo_stock numeric; v_nuevo_costo numeric; v_id bigint;
BEGIN
  IF p_cantidad <= 0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor que cero'; END IF;
  INSERT INTO inventario.existencia(almacen_id,producto_id) VALUES(p_almacen_id,p_producto_id)
  ON CONFLICT DO NOTHING;
  SELECT stock_actual,costo_promedio INTO v_stock,v_costo FROM inventario.existencia
  WHERE almacen_id=p_almacen_id AND producto_id=p_producto_id FOR UPDATE;
  IF p_naturaleza='S' AND v_stock < p_cantidad THEN
    RAISE EXCEPTION 'Stock insuficiente. Producto %, disponible %, solicitado %',p_producto_id,v_stock,p_cantidad USING ERRCODE='P0001';
  END IF;
  IF p_naturaleza='E' THEN
    v_nuevo_stock:=v_stock+p_cantidad;
    v_nuevo_costo:=CASE WHEN v_nuevo_stock=0 THEN 0 ELSE round(((v_stock*v_costo)+(p_cantidad*p_costo))/v_nuevo_stock,6) END;
  ELSIF p_naturaleza='S' THEN
    v_nuevo_stock:=v_stock-p_cantidad; v_nuevo_costo:=v_costo;
  ELSE RAISE EXCEPTION 'Naturaleza inválida'; END IF;
  UPDATE inventario.existencia SET stock_actual=v_nuevo_stock,costo_promedio=v_nuevo_costo,actualizado_en=clock_timestamp()
  WHERE almacen_id=p_almacen_id AND producto_id=p_producto_id;
  INSERT INTO inventario.movimiento(almacen_id,producto_id,lote_id,tipo_movimiento,naturaleza,cantidad,costo_unitario,saldo_cantidad,saldo_costo,origen_tipo,origen_id,detalle_id,motivo,usuario_id,request_id)
  VALUES(p_almacen_id,p_producto_id,p_lote_id,p_tipo,p_naturaleza,p_cantidad,p_costo,v_nuevo_stock,v_nuevo_costo,p_origen_tipo,p_origen_id,p_detalle_id,p_motivo,p_usuario_id,p_request_id)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION ventas.sp_abrir_caja(p_caja_id bigint,p_usuario_id bigint,p_monto numeric,p_request_id uuid)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_uuid uuid; v_sucursal bigint;
BEGIN
 SELECT sucursal_id INTO v_sucursal FROM ventas.caja WHERE id=p_caja_id AND activo;
 IF NOT FOUND THEN RAISE EXCEPTION 'Caja inexistente o inactiva'; END IF;
 IF p_monto<0 THEN RAISE EXCEPTION 'Monto de apertura inválido'; END IF;
 INSERT INTO ventas.turno_caja(caja_id,usuario_apertura_id,monto_apertura)
 VALUES(p_caja_id,p_usuario_id,p_monto) RETURNING uuid INTO v_uuid;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id)
 VALUES(p_usuario_id,'ventas','turno_caja','ABRIR',v_uuid::text,jsonb_build_object('monto',p_monto),p_request_id);
 RETURN v_uuid;
END $$;

CREATE OR REPLACE FUNCTION ventas.sp_cerrar_caja(p_turno_id bigint,p_usuario_id bigint,p_monto_contado numeric,p_request_id uuid)
RETURNS TABLE(monto_esperado numeric,diferencia numeric) LANGUAGE plpgsql AS $$
DECLARE v_apertura numeric; v_ingresos numeric; v_egresos numeric; v_esperado numeric; v_diferencia numeric;
BEGIN
 SELECT monto_apertura INTO v_apertura FROM ventas.turno_caja WHERE id=p_turno_id AND estado='ABIERTO' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Turno no existe o ya está cerrado'; END IF;
 SELECT COALESCE(sum(CASE WHEN tipo='INGRESO' THEN importe ELSE 0 END),0),COALESCE(sum(CASE WHEN tipo='EGRESO' THEN importe ELSE 0 END),0)
 INTO v_ingresos,v_egresos FROM ventas.movimiento_caja WHERE turno_caja_id=p_turno_id;
 v_esperado:=round(v_apertura+v_ingresos-v_egresos,2); v_diferencia:=round(p_monto_contado-v_esperado,2);
 UPDATE ventas.turno_caja SET fecha_cierre=clock_timestamp(),usuario_cierre_id=p_usuario_id,monto_esperado=v_esperado,monto_contado=p_monto_contado,diferencia=v_diferencia,estado='CERRADO' WHERE id=p_turno_id;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id)
 VALUES(p_usuario_id,'ventas','turno_caja','CERRAR',p_turno_id::text,jsonb_build_object('esperado',v_esperado,'contado',p_monto_contado,'diferencia',v_diferencia),p_request_id);
 monto_esperado:=v_esperado; diferencia:=v_diferencia; RETURN NEXT;
END $$;

-- Registro atómico de venta. Detalles: producto_id,presentacion_id,cantidad,precio_unitario,descuento.
-- Pagos: metodo_pago_id,importe,referencia,entidad_financiera,ultimos_4_digitos.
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
 -- Bloqueo determinista de existencias. PostgreSQL no permite FOR UPDATE con DISTINCT.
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

CREATE OR REPLACE FUNCTION ventas.sp_anular_venta(p_venta_id bigint,p_motivo text,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v record;
BEGIN
 PERFORM 1 FROM ventas.venta WHERE id=p_venta_id AND estado='EMITIDA' FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Venta no emitida o ya anulada'; END IF;
 FOR v IN SELECT vd.*,ve.almacen_id FROM ventas.venta_detalle vd JOIN ventas.venta ve ON ve.id=vd.venta_id WHERE vd.venta_id=p_venta_id LOOP
   PERFORM inventario.fn_registrar_movimiento(v.almacen_id,v.producto_id,NULL,'DEVOLUCION_VENTA','E',v.cantidad_base,v.costo_unitario,'VENTA',p_venta_id,v.id,p_motivo,p_usuario_id,p_request_id);
 END LOOP;
 UPDATE ventas.venta SET estado='ANULADA',actualizado_en=clock_timestamp() WHERE id=p_venta_id;
 UPDATE ventas.comprobante SET estado='ANULADO' WHERE venta_id=p_venta_id;
 UPDATE ventas.pago SET estado='ANULADO' WHERE venta_id=p_venta_id;
 INSERT INTO ventas.movimiento_caja(turno_caja_id,tipo,concepto,importe,usuario_id,request_id)
 SELECT turno_caja_id,'EGRESO','Anulación venta '||p_venta_id,sum(p.importe),p_usuario_id,p_request_id FROM ventas.venta ve JOIN ventas.pago p ON p.venta_id=ve.id WHERE ve.id=p_venta_id AND p.estado='ANULADO' GROUP BY turno_caja_id;
 INSERT INTO seguridad.auditoria(usuario_id,esquema,tabla,operacion,entidad_id,datos_nuevos,request_id) VALUES(p_usuario_id,'ventas','venta','ANULAR',p_venta_id::text,jsonb_build_object('motivo',p_motivo),p_request_id);
END $$;

-- Ajuste inventario positivo o negativo.
CREATE OR REPLACE FUNCTION inventario.sp_registrar_ajuste(p_almacen_id bigint,p_producto_id bigint,p_naturaleza char,p_cantidad numeric,p_costo numeric,p_motivo text,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
BEGIN
 IF nullif(trim(p_motivo),'') IS NULL THEN RAISE EXCEPTION 'El motivo es obligatorio'; END IF;
 RETURN inventario.fn_registrar_movimiento(p_almacen_id,p_producto_id,NULL,'AJUSTE',p_naturaleza,p_cantidad,p_costo,'AJUSTE',NULL,NULL,p_motivo,p_usuario_id,p_request_id);
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_transferir_stock(p_almacen_origen bigint,p_almacen_destino bigint,p_producto_id bigint,p_cantidad numeric,p_usuario_id bigint,p_request_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_costo numeric;
BEGIN
 IF p_almacen_origen=p_almacen_destino THEN RAISE EXCEPTION 'Almacenes deben ser distintos'; END IF;
 SELECT costo_promedio INTO v_costo FROM inventario.existencia WHERE almacen_id=p_almacen_origen AND producto_id=p_producto_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Producto sin existencia en origen'; END IF;
 PERFORM inventario.fn_registrar_movimiento(p_almacen_origen,p_producto_id,NULL,'TRANSFERENCIA','S',p_cantidad,v_costo,'TRANSFERENCIA',NULL,NULL,'Salida por transferencia',p_usuario_id,p_request_id);
 PERFORM inventario.fn_registrar_movimiento(p_almacen_destino,p_producto_id,NULL,'TRANSFERENCIA','E',p_cantidad,v_costo,'TRANSFERENCIA',NULL,NULL,'Entrada por transferencia',p_usuario_id,gen_random_uuid());
END $$;

-- =============================================================================
-- VISTAS DE REPORTES
-- =============================================================================

CREATE VIEW reportes.v_stock_actual AS
SELECT s.nombre sucursal,a.codigo almacen_codigo,a.nombre almacen,p.sku,p.nombre producto,u.simbolo unidad,
       e.stock_actual,e.stock_reservado,e.stock_actual-e.stock_reservado stock_disponible,e.costo_promedio,
       round(e.stock_actual*e.costo_promedio,2) stock_valorizado,p.stock_minimo
FROM inventario.existencia e JOIN inventario.almacen a ON a.id=e.almacen_id JOIN configuracion.sucursal s ON s.id=a.sucursal_id
JOIN maestros.producto p ON p.id=e.producto_id JOIN maestros.unidad_medida u ON u.codigo=p.unidad_medida_codigo;

CREATE VIEW reportes.v_ventas_diarias AS
SELECT v.sucursal_id,(v.fecha_emision AT TIME ZONE 'America/Lima')::date fecha,count(*) cantidad_ventas,
       sum(v.subtotal_gravado) base_gravada,sum(v.igv_total) igv,sum(v.importe_total) total
FROM ventas.venta v WHERE v.estado='EMITIDA' GROUP BY v.sucursal_id,(v.fecha_emision AT TIME ZONE 'America/Lima')::date;

-- =============================================================================
-- DATOS MAESTROS INICIALES
-- =============================================================================

INSERT INTO maestros.moneda VALUES ('PEN','Sol','S/',2,true) ON CONFLICT DO NOTHING;
INSERT INTO maestros.tipo_documento_identidad(codigo,nombre,longitud,patron) VALUES
('0','Sin documento',NULL,NULL),('1','DNI',8,'^[0-9]{8}$'),('4','Carné de extranjería',NULL,NULL),('6','RUC',11,'^[0-9]{11}$'),('7','Pasaporte',NULL,NULL)
ON CONFLICT DO NOTHING;
INSERT INTO maestros.unidad_medida(codigo,nombre,simbolo,permite_decimales) VALUES
('NIU','Unidad','und',false),('KGM','Kilogramo','kg',true),('GRM','Gramo','g',true),('LTR','Litro','L',true),('MLT','Mililitro','ml',true),('BX','Caja','caja',false),('PK','Paquete','paq',false)
ON CONFLICT DO NOTHING;
INSERT INTO maestros.tipo_afectacion_igv VALUES
('10','Gravado - Operación onerosa','GRAVADO',true),('20','Exonerado - Operación onerosa','EXONERADO',true),('30','Inafecto - Operación onerosa','INAFECTO',true),('40','Exportación','EXPORTACION',true)
ON CONFLICT DO NOTHING;
INSERT INTO ventas.tipo_comprobante VALUES
('01','Factura',true,false,true,true),('03','Boleta de venta',true,false,false,true),('07','Nota de crédito',true,true,false,true),('08','Nota de débito',true,true,false,true),('NV','Nota de venta / ticket interno',false,false,false,true)
ON CONFLICT DO NOTHING;
INSERT INTO maestros.metodo_pago(codigo,nombre,tipo,requiere_referencia,afecta_caja) VALUES
('EFECTIVO','Efectivo','EFECTIVO',false,true),('TARJETA_DEBITO','Tarjeta de débito','TARJETA',true,true),('TARJETA_CREDITO','Tarjeta de crédito','TARJETA',true,true),('YAPE','Yape','BILLETERA',true,true),('PLIN','Plin','BILLETERA',true,true),('TRANSFERENCIA','Transferencia bancaria','TRANSFERENCIA',true,true),('DEPOSITO','Depósito bancario','DEPOSITO',true,true),('CREDITO','Crédito','CREDITO',false,false)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO seguridad.rol(codigo,nombre) VALUES ('ADMIN','Administrador'),('VENDEDOR','Vendedor'),('ALMACENERO','Almacenero') ON CONFLICT DO NOTHING;
INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES
('VENTAS.CREAR','VENTAS','CREAR','Registrar ventas'),('VENTAS.ANULAR','VENTAS','ANULAR','Anular ventas'),('CAJA.ABRIR','CAJA','ABRIR','Abrir caja'),('CAJA.CERRAR','CAJA','CERRAR','Cerrar caja'),('INVENTARIO.AJUSTAR','INVENTARIO','AJUSTAR','Registrar ajustes'),('INVENTARIO.TRANSFERIR','INVENTARIO','TRANSFERIR','Transferir stock'),('COMPRAS.CREAR','COMPRAS','CREAR','Registrar compras'),('REPORTES.VER','REPORTES','VER','Consultar reportes') ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN ('VENTAS.CREAR','CAJA.ABRIR','CAJA.CERRAR') WHERE r.codigo='VENDEDOR' ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r JOIN seguridad.permiso p ON p.codigo IN ('INVENTARIO.AJUSTAR','INVENTARIO.TRANSFERIR','COMPRAS.CREAR') WHERE r.codigo='ALMACENERO' ON CONFLICT DO NOTHING;

-- Triggers de actualización.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['configuracion.empresa','configuracion.sucursal','configuracion.serie_comprobante','seguridad.usuario','maestros.persona','maestros.producto','ventas.venta'] LOOP
   EXECUTE format('CREATE TRIGGER trg_actualizado BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION maestros.fn_actualizar_timestamp()',t);
 END LOOP;
END $$;

COMMIT;

-- IMPORTANTE:
-- 1) Crear el primer usuario desde NestJS, generando password_hash con Argon2id.
-- 2) Configurar empresa, sucursal, almacén, caja y series antes de vender.
-- 3) Ejecutar respaldos automáticos y usar migraciones versionadas.
-- 4) En producción, revocar DML directo al rol de la API y otorgar solo SELECT/EXECUTE necesarios.
