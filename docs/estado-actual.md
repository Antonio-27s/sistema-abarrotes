# Estado funcional y técnico

## Alcance consolidado

El sistema cubre la operación interna de una empresa de abarrotes: seguridad, catálogo, precios, compras, inventario, lotes, POS, ventas, caja, transferencias y reportes. Está orientado a Perú y maneja DNI, RUC, IGV, PEN, tipos de documento, métodos de pago y correlativos internos.

La facturación electrónica y la integración con SUNAT están explícitamente fuera del alcance actual y de los siguientes incrementos. Su análisis se reserva para una etapa futura lejana.

## Funcionalidad disponible

### Seguridad y configuración

- Login, renovación y cierre de sesión.
- Access token breve y refresh token opaco almacenado como hash.
- Argon2id para contraseñas.
- Usuarios, roles, permisos y sucursal activa.
- Empresa, sucursales y almacenes.
- Inicialización controlada de empresa y primer administrador.

### Productos y precios

- Productos, categorías, marcas y unidades.
- Presentaciones y conversiones a unidad base.
- Listas de precios por sucursal.
- Precio efectivo usado por el POS.

### Inventario y lotes

- Existencias, reservado, disponible, costo promedio y kardex.
- Ajustes y movimientos transaccionales.
- Lotes, fabricación, vencimiento, merma y alertas.
- FEFO para recomendaciones y salidas controladas.

### Compras y proveedores

- Proveedores y datos fiscales.
- Compras con detalles, pagos, lotes y vencimientos.
- Ingreso de stock y costo mediante procedimientos PostgreSQL.

### POS, ventas y caja

- Venta con presentación, conversión, lista de precios y múltiples pagos.
- Asignación automática FEFO, incluso dividida entre varios lotes.
- Historial, detalle, comprobante interno y PDF.
- Devolución y anulación con restauración a los lotes originales.
- Apertura, movimientos, arqueo y cierre de caja.

### Transferencias

- Estados `BORRADOR`, `ENVIADA`, `RECIBIDA_PARCIAL`, `RECIBIDA` y `CANCELADA`.
- Origen y destino en almacenes de una misma o distinta sucursal.
- Edición del borrador antes del despacho.
- Despacho FEFO y salida del stock origen.
- Mercadería en tránsito hasta que el destino procese la recepción.
- Recepciones parciales y completas.
- Cantidad procesada separada de cantidad aceptada.
- Productos conformes ingresan al stock destino; faltantes y dañados no lo incrementan.
- Costos transferidos al almacén destino.
- Usuarios responsables, observaciones e historial de recepciones.
- Fecha estimada, días en tránsito y alertas de atraso.
- PDF y reporte CSV valorizado de mercadería en tránsito.
- Permisos y límites por sucursal para crear, despachar, recibir y cancelar.

## Persistencia validada

- PostgreSQL 16.
- Migraciones versionadas `0001`–`0015` (las `0014` y `0015` requieren `pnpm db:test` en un entorno con Docker).
- Inicialización desde una base vacía aprobada en Docker.
- Pruebas `database/tests/001_smoke.sql` y `002_database_contracts.sql` aprobadas.
- Funciones, procedimientos, tablas, vistas y permisos contractuales presentes.

## Verificación de aplicación

Último resultado registrado:

- API: 23 suites y 59 pruebas aprobadas.
- Contracts: build aprobado.
- NestJS: build aprobado.
- Next.js: build aprobado.
- Login y acceso al panel verificados en Codespaces.

## Trabajo pendiente prioritario

1. Pruebas de integración con datos para el ciclo completo de transferencias.
2. Pruebas de concurrencia e idempotencia ante reintentos simultáneos.
3. Flujo formal de resolución de incidencias de transferencia.
4. Línea de tiempo documental consolidada.
5. Alertas operativas y reportes comparativos por periodo.
6. Pruebas end-to-end del navegador para flujos críticos.
7. Revisión de seguridad y observabilidad antes de cualquier despliegue productivo.

## Exclusión de alcance

No desarrollar en la etapa actual ni en los incrementos cercanos:

- Emisión electrónica SUNAT.
- Firma digital de comprobantes.
- XML UBL.
- Envío a OSE/SUNAT.
- CDR, resúmenes diarios y comunicaciones de baja.

Estos componentes pertenecen a una etapa futura lejana y requerirán un diseño, certificación y plan de cumplimiento independientes.
