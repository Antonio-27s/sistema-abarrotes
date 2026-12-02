BEGIN;
SELECT maestros.fn_validar_dni('12345678') AS dni_valido;
SELECT NOT maestros.fn_validar_dni('1234') AS dni_invalido;
SELECT codigo,nombre FROM maestros.moneda WHERE codigo='PEN';
SELECT count(*) >= 8 AS metodos_pago_cargados FROM maestros.metodo_pago;
ROLLBACK;
