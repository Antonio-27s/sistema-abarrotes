BEGIN;

CREATE TABLE IF NOT EXISTS inventario.existencia_lote(
  almacen_id bigint NOT NULL REFERENCES inventario.almacen(id),
  lote_id bigint NOT NULL REFERENCES inventario.lote(id),
  stock_actual maestros.d_cantidad NOT NULL DEFAULT 0 CHECK(stock_actual>=0),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(almacen_id,lote_id)
);
CREATE INDEX IF NOT EXISTS ix_existencia_lote_fefo ON inventario.existencia_lote(almacen_id,lote_id) WHERE stock_actual>0;

CREATE OR REPLACE FUNCTION inventario.fn_actualizar_existencia_lote()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_stock numeric;
BEGIN
 IF NEW.lote_id IS NULL THEN RETURN NEW;END IF;
 INSERT INTO inventario.existencia_lote(almacen_id,lote_id) VALUES(NEW.almacen_id,NEW.lote_id) ON CONFLICT DO NOTHING;
 SELECT stock_actual INTO v_stock FROM inventario.existencia_lote WHERE almacen_id=NEW.almacen_id AND lote_id=NEW.lote_id FOR UPDATE;
 IF NEW.naturaleza='S' AND v_stock<NEW.cantidad THEN RAISE EXCEPTION 'Stock insuficiente en el lote. Disponible %, solicitado %',v_stock,NEW.cantidad;END IF;
 UPDATE inventario.existencia_lote SET stock_actual=stock_actual+CASE WHEN NEW.naturaleza='E' THEN NEW.cantidad ELSE -NEW.cantidad END,actualizado_en=clock_timestamp() WHERE almacen_id=NEW.almacen_id AND lote_id=NEW.lote_id;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_movimiento_existencia_lote ON inventario.movimiento;
CREATE TRIGGER trg_movimiento_existencia_lote BEFORE INSERT ON inventario.movimiento FOR EACH ROW EXECUTE FUNCTION inventario.fn_actualizar_existencia_lote();

-- Reconstruye saldos de lotes existentes provenientes del kardex.
INSERT INTO inventario.existencia_lote(almacen_id,lote_id,stock_actual)
SELECT almacen_id,lote_id,sum(CASE WHEN naturaleza='E' THEN cantidad ELSE -cantidad END)
FROM inventario.movimiento WHERE lote_id IS NOT NULL GROUP BY almacen_id,lote_id
HAVING sum(CASE WHEN naturaleza='E' THEN cantidad ELSE -cantidad END)>=0
ON CONFLICT(almacen_id,lote_id) DO UPDATE SET stock_actual=EXCLUDED.stock_actual,actualizado_en=clock_timestamp();

CREATE OR REPLACE FUNCTION inventario.fn_lotes_fefo(p_almacen_id bigint,p_producto_id bigint,p_cantidad numeric)
RETURNS TABLE(lote_id bigint,numero_lote varchar,fecha_vencimiento date,cantidad numeric) LANGUAGE plpgsql STABLE AS $$
DECLARE r record;v_pendiente numeric:=p_cantidad;v_tomar numeric;
BEGIN
 FOR r IN SELECT l.id,l.numero_lote,l.fecha_vencimiento,el.stock_actual FROM inventario.existencia_lote el JOIN inventario.lote l ON l.id=el.lote_id WHERE el.almacen_id=p_almacen_id AND l.producto_id=p_producto_id AND el.stock_actual>0 AND (l.fecha_vencimiento IS NULL OR l.fecha_vencimiento>=current_date) ORDER BY l.fecha_vencimiento NULLS LAST,l.id LOOP
  EXIT WHEN v_pendiente<=0;v_tomar=least(v_pendiente,r.stock_actual);lote_id=r.id;numero_lote=r.numero_lote;fecha_vencimiento=r.fecha_vencimiento;cantidad=v_tomar;v_pendiente=v_pendiente-v_tomar;RETURN NEXT;
 END LOOP;
 IF v_pendiente>0 THEN RAISE EXCEPTION 'Stock FEFO insuficiente. Faltan % unidades',v_pendiente;END IF;
END $$;

CREATE OR REPLACE FUNCTION inventario.sp_registrar_merma_lote(p_almacen_id bigint,p_lote_id bigint,p_cantidad numeric,p_motivo text,p_usuario_id bigint,p_request_id uuid)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_producto bigint;v_costo numeric;
BEGIN
 IF p_cantidad<=0 OR length(trim(p_motivo))<5 THEN RAISE EXCEPTION 'Cantidad y motivo válido son obligatorios';END IF;
 SELECT l.producto_id,e.costo_promedio INTO v_producto,v_costo FROM inventario.lote l JOIN inventario.existencia e ON e.producto_id=l.producto_id AND e.almacen_id=p_almacen_id WHERE l.id=p_lote_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Lote o existencia inexistente';END IF;
 RETURN inventario.fn_registrar_movimiento(p_almacen_id,v_producto,p_lote_id,'MERMA','S',p_cantidad,v_costo,'MERMA',NULL,NULL,p_motivo,p_usuario_id,p_request_id);
END $$;

CREATE OR REPLACE VIEW reportes.v_lotes_vencimiento AS
SELECT a.sucursal_id,el.almacen_id,a.nombre AS almacen,l.producto_id,p.sku,p.nombre AS producto,l.id AS lote_id,l.numero_lote,l.fecha_fabricacion,l.fecha_vencimiento,el.stock_actual,
 CASE WHEN l.fecha_vencimiento IS NULL THEN NULL ELSE l.fecha_vencimiento-current_date END AS dias_para_vencer,
 CASE WHEN l.fecha_vencimiento<current_date THEN 'VENCIDO' WHEN l.fecha_vencimiento<=current_date+interval '30 days' THEN 'POR_VENCER' ELSE 'VIGENTE' END AS estado
FROM inventario.existencia_lote el JOIN inventario.lote l ON l.id=el.lote_id JOIN inventario.almacen a ON a.id=el.almacen_id JOIN maestros.producto p ON p.id=l.producto_id WHERE el.stock_actual>0;

INSERT INTO seguridad.permiso(codigo,modulo,accion,descripcion) VALUES('LOTES.VER','INVENTARIO','VER_LOTES','Consultar lotes y vencimientos'),('LOTES.MERMA','INVENTARIO','MERMA','Registrar merma por lote') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ADMIN' AND p.codigo IN('LOTES.VER','LOTES.MERMA') ON CONFLICT DO NOTHING;
INSERT INTO seguridad.rol_permiso(rol_id,permiso_id) SELECT r.id,p.id FROM seguridad.rol r CROSS JOIN seguridad.permiso p WHERE r.codigo='ALMACENERO' AND p.codigo IN('LOTES.VER','LOTES.MERMA') ON CONFLICT DO NOTHING;
COMMIT;
