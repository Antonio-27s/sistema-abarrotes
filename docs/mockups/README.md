# Mockups de visualización · Abarrotes POS

Tres propuestas estáticas para explorar una mejora visual del frontend sin alterar la aplicación productiva. Todas usan la paleta **azul, celeste y blanco**, con los mismos datos ficticios para facilitar la comparación.

## Paleta aplicada

| Color         | Hex       | Uso principal                                                                     |
| ------------- | --------- | --------------------------------------------------------------------------------- |
| Azul          | `#2563EB` | Acciones primarias, navegación activa, enlaces y series principales.              |
| Azul profundo | `#1E3A8A` | Barras laterales, fondos oscuros y degradados. Es un matiz de contraste del azul. |
| Celeste       | `#38BDF8` | Acentos, indicadores, gráficos y estados destacados.                              |
| Celeste claro | `#E0F2FE` | Fondos suaves, hover y superficies secundarias.                                   |
| Blanco        | `#FFFFFF` | Tarjetas, texto sobre fondos oscuros y espacios de respiro.                       |

Los rojos y ámbares se conservan únicamente como colores semánticos para errores, vencimientos y alertas de stock.

## Propuestas

| Archivo                  | Dirección      | Idea principal                                                                                   |
| ------------------------ | -------------- | ------------------------------------------------------------------------------------------------ |
| `index.html`             | Galería        | Punto de entrada, muestras de color y comparación de las tres alternativas.                      |
| `opcion-a-claro.html`    | Azul operativo | Base blanca, navegación azul profundo y acciones azules; mantiene una curva de aprendizaje baja. |
| `opcion-b-oscuro.html`   | Azul ejecutivo | Fondo azul marino con gráficos azul/celeste para supervisión y lectura de tendencias.            |
| `opcion-c-compacto.html` | Celeste móvil  | Degradado azul-celeste, tarjetas blancas y navegación inferior para vender rápidamente.          |

## Mockups por módulo

La carpeta `modulos/` amplía la exploración a los 14 módulos restantes. El catálogo se abre en `modulos/index.html` e incluye una matriz con una recomendación y dos variantes por módulo.

| Módulo              | Recomendación principal                                  | Variantes sugeridas                                     |
| ------------------- | -------------------------------------------------------- | ------------------------------------------------------- |
| Punto de venta      | Catálogo táctil con carrito y total siempre visibles     | Modo scanner, favoritos, cobro en pasos                 |
| Inventario          | Tabla de existencias con kardex contextual               | Mapa por almacén, kardex lateral, modo conteo           |
| Compras             | Asistente por proveedor, productos, pago y confirmación  | Recepción contra orden, duplicar compra, pago parcial   |
| Historial de ventas | Lista maestro-detalle con vista previa del ticket        | Devolución guiada, filtros guardados                    |
| Caja y turnos       | Arqueo por denominación y movimientos en línea de tiempo | Conteo ciego, arqueo por método, ticket de cierre       |
| Productos           | Catálogo con ficha rápida de edición                     | Tarjetas con foto, edición masiva, etiquetas            |
| Lotes               | Semáforo de vencimientos y explicación FEFO              | Calendario, merma guiada, trazabilidad                  |
| Transferencias      | Tablero por estado con origen y destino                  | Timeline, recepción con diferencias, vista por ruta     |
| Proveedores         | Directorio con cuenta corriente lateral                  | Ranking, estado de cuenta, contactos múltiples          |
| Precios             | Matriz editable con margen y simulador                   | Comparador de listas, simulador, vigencias              |
| Reportes            | Widgets con filtros globales y exportación               | Reportes guardados, comparativo, exportación programada |
| Usuarios            | Lista simple con editor de acceso por sucursal           | Matriz de accesos, invitación, sesiones                 |
| Roles y permisos    | Matriz auditable por rol y módulo                        | Comparar, clonar, vista de diferencias                  |
| Configuración       | Secciones de ajustes con lista de verificación           | Asistente inicial, series por sucursal, vista previa    |

Los archivos compartidos `modulos/assets/modules.css`, `modules.js` e `icons.svg` mantienen consistencia visual y responsive. Cada página es estática y puede abrirse de forma independiente.

## Cómo visualizarlos

No requieren instalación ni conexión con la API. Se pueden abrir directamente en un navegador o servir como archivos estáticos:

```bash
python3 -m http.server 4173 --bind 0.0.0.0 --directory docs/mockups
```

Después abre `http://localhost:4173`. En un Codespace o entorno con proxy, utiliza el puerto reenviado `4173`.

## Alcance

- Son mockups HTML/CSS con una pequeña interacción para los menús móviles.
- No consumen endpoints, no modifican `apps/web` y no sustituyen componentes de producción.
- Incluyen layouts para escritorio y celular; las tablas anchas se desplazan dentro de su contenedor.
- Los mockups de módulos comparten tokens y componentes, pero varían la disposición según la tarea.
- Las cifras, clientes y documentos son ilustrativos.
- Las propuestas no representan todavía una decisión de diseño ni criterios de aceptación cerrados.

## Criterios para elegir

1. **Claridad operativa:** tiempo necesario para encontrar venta, caja, stock y alertas.
2. **Contraste:** legibilidad del azul y celeste en textos, controles y gráficos.
3. **Densidad útil:** cantidad de información visible sin saturar la pantalla.
4. **Uso táctil:** tamaño de controles, recorrido del pulgar y facilidad para vender.
5. **Continuidad:** esfuerzo de adopción para los usuarios actuales.

Una vez elegida una dirección, el siguiente paso sería convertir sus tokens, componentes y patrones responsive en cambios del frontend real, manteniendo las pruebas y la autorización actuales.
