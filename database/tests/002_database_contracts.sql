BEGIN;

DO $$
DECLARE missing text;
BEGIN
  SELECT string_agg(signature, ', ')
  INTO missing
  FROM (VALUES
    ('ventas.sp_registrar_venta(jsonb,jsonb,jsonb,bigint,uuid)'),
    ('compras.sp_registrar_compra(jsonb,jsonb,jsonb,bigint,uuid)'),
    ('inventario.sp_registrar_ajuste(bigint,bigint,character,numeric,numeric,text,bigint,uuid)'),
    ('ventas.sp_abrir_caja(bigint,bigint,numeric,uuid)'),
    ('ventas.sp_cerrar_caja(bigint,bigint,numeric,uuid)'),
    ('ventas.sp_registrar_movimiento_caja(bigint,character varying,character varying,numeric,bigint,uuid)'),
    ('maestros.sp_guardar_cliente(jsonb,bigint,uuid)'),
    ('ventas.sp_registrar_devolucion(bigint,jsonb,text,character varying,jsonb,bigint,uuid)'),
    ('maestros.sp_guardar_presentacion(jsonb,bigint,uuid)'),
    ('maestros.sp_guardar_lista_precio(jsonb,bigint,uuid)'),
    ('maestros.fn_precio_venta(bigint,bigint,bigint)'),
    ('inventario.fn_lotes_fefo(bigint,bigint,numeric)'),
    ('inventario.sp_registrar_merma_lote(bigint,bigint,numeric,text,bigint,uuid)'),
    ('inventario.fn_registrar_movimiento(bigint,bigint,bigint,character varying,character,numeric,numeric,character varying,bigint,bigint,text,bigint,uuid)')
  ) expected(signature)
  WHERE to_regprocedure(signature) IS NULL;

  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Faltan funciones esperadas: %', missing;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM maestros.moneda WHERE codigo='PEN') THEN
    RAISE EXCEPTION 'No existe moneda PEN';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM seguridad.permiso WHERE codigo='CAJA.VER') THEN
    RAISE EXCEPTION 'No existe permiso CAJA.VER';
  END IF;
END $$;

ROLLBACK;

-- Contratos del flujo documental de transferencias avanzadas.
DO $$ BEGIN
 IF to_regprocedure('inventario.sp_crear_transferencia(jsonb,jsonb,bigint,uuid)') IS NULL THEN RAISE EXCEPTION 'Falta sp_crear_transferencia'; END IF;
 IF to_regprocedure('inventario.sp_actualizar_transferencia(bigint,jsonb,jsonb,bigint,uuid)') IS NULL THEN RAISE EXCEPTION 'Falta sp_actualizar_transferencia'; END IF;
 IF to_regprocedure('inventario.sp_enviar_transferencia(bigint,bigint,uuid)') IS NULL THEN RAISE EXCEPTION 'Falta sp_enviar_transferencia'; END IF;
 IF to_regprocedure('inventario.sp_recibir_transferencia(bigint,jsonb,text,bigint,uuid)') IS NULL THEN RAISE EXCEPTION 'Falta sp_recibir_transferencia'; END IF;
 IF to_regprocedure('inventario.sp_cancelar_transferencia(bigint,text,bigint,uuid)') IS NULL THEN RAISE EXCEPTION 'Falta sp_cancelar_transferencia'; END IF;
 IF to_regclass('reportes.v_mercaderia_transito') IS NULL THEN RAISE EXCEPTION 'Falta reporte de mercadería en tránsito'; END IF;
 IF NOT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema='inventario' AND table_name='transferencia_detalle_lote') THEN RAISE EXCEPTION 'Falta trazabilidad de lotes transferidos'; END IF;
 IF NOT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema='inventario' AND table_name='transferencia_recepcion_detalle') THEN RAISE EXCEPTION 'Falta auditoría detallada de recepciones'; END IF;
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='inventario' AND table_name='transferencia' AND column_name='fecha_entrega_estimada') THEN RAISE EXCEPTION 'Falta planificación de entrega de transferencia'; END IF;
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='inventario' AND table_name='transferencia_detalle' AND column_name='cantidad_aceptada') THEN RAISE EXCEPTION 'Falta cantidad aceptada separada de incidencias'; END IF;
END $$;
