# ADR-003: Facturación electrónica diferida

## Estado

Aceptada.

## Contexto

El sistema necesita consolidar primero la operación interna: catálogo, precios, compras, inventario, lotes, POS, ventas, caja, transferencias, seguridad y reportes. La facturación electrónica peruana implica XML UBL, firma digital, certificados, comunicación con OSE/SUNAT, CDR, contingencias, resúmenes y cumplimiento normativo independiente.

## Decisión

La facturación electrónica y la integración SUNAT no se desarrollarán en la etapa actual ni en los incrementos próximos. Se reservan para una etapa futura lejana, sujeta a un análisis funcional, legal y técnico específico.

Los comprobantes existentes son documentos internos. No deben presentarse como comprobantes electrónicos SUNAT.

## Consecuencias

- Ventas, POS y caja continúan sin dependencia de SUNAT.
- No se incorporan certificados, firma digital, XML UBL, OSE, CDR ni colas de envío.
- El modelo conserva tipos documentales y datos tributarios peruanos para la operación interna y una futura evolución.
- Cualquier implementación futura requerirá nuevos ADR, pruebas de certificación, seguridad de certificados y estrategia de contingencia.
