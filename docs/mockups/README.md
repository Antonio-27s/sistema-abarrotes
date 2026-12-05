# Mockups de visualización · Abarrotes POS

Tres propuestas estáticas para explorar una mejora visual del frontend sin alterar la aplicación productiva. Todas usan los mismos datos ficticios para facilitar la comparación.

## Propuestas

| Archivo                  | Dirección        | Idea principal                                                                                      |
| ------------------------ | ---------------- | --------------------------------------------------------------------------------------------------- |
| `index.html`             | Galería          | Punto de entrada y comparación de las tres alternativas.                                            |
| `opcion-a-claro.html`    | Claro operativo  | Evolución del diseño actual, con más jerarquía, accesos rápidos y alertas laterales.                |
| `opcion-b-oscuro.html`   | Oscuro ejecutivo | Tablero analítico de alto contraste con tendencias, métodos de pago y meta mensual.                 |
| `opcion-c-compacto.html` | Compacto móvil   | Interacción mobile-first con navegación inferior, botón central de venta y operaciones en tarjetas. |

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
- Los colores, cifras, clientes y documentos son ilustrativos.
- Las propuestas no representan todavía una decisión de diseño ni criterios de aceptación cerrados.

## Criterios para elegir

1. **Claridad operativa:** tiempo necesario para encontrar venta, caja, stock y alertas.
2. **Densidad útil:** cantidad de información visible sin saturar la pantalla.
3. **Uso táctil:** tamaño de controles, recorrido del pulgar y facilidad para vender.
4. **Continuidad:** esfuerzo de adopción para los usuarios actuales.
5. **Escalabilidad:** capacidad de incorporar nuevos módulos sin recargar la navegación.

Una vez elegida una dirección, el siguiente paso sería convertir sus tokens, componentes y patrones responsive en cambios del frontend real, manteniendo las pruebas y la autorización actuales.
