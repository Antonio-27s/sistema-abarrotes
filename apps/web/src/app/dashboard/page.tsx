'use client';

import Link from 'next/link';
import { useAuth } from '../../modules/auth/auth-context';

const cards = [
  {
    href: '/dashboard/pos',
    title: 'Punto de venta',
    text: 'Registra ventas, aplica FEFO y emite comprobantes internos.',
    permission: 'VENTAS.CREAR',
  },
  {
    href: '/dashboard/inventario',
    title: 'Inventario',
    text: 'Consulta stock, kardex, valorización y transferencias.',
    permission: 'INVENTARIO.VER',
  },
  {
    href: '/dashboard/compras',
    title: 'Compras',
    text: 'Gestiona proveedores, recepciones, lotes y pagos.',
    permission: 'COMPRAS.VER',
  },
  {
    href: '/dashboard/reportes',
    title: 'Reportes',
    text: 'Analiza ventas, compras, caja y alertas operativas.',
    permission: 'REPORTES.VER',
  },
];

const shortcuts = [
  ['/dashboard/productos', 'Productos', 'Catálogo, precios e impuestos', 'PRODUCTOS.VER'],
  ['/dashboard/lotes', 'Lotes', 'Vencimientos, mermas y FEFO', 'LOTES.VER'],
  ['/dashboard/transferencias', 'Transferencias', 'Despacho y recepción', 'TRANSFERENCIAS.VER'],
  ['/dashboard/caja', 'Caja y turnos', 'Apertura, arqueo y cierre', 'CAJA.VER'],
  ['/dashboard/usuarios', 'Usuarios', 'Accesos, roles y sucursales', 'USUARIOS.VER'],
  ['/dashboard/configuracion', 'Configuración', 'Empresa, sucursales y almacenes', 'CONFIGURACION.VER'],
];

export default function DashboardPage() {
  const { can } = useAuth();
  const visibleCards = cards.filter((card) => can(card.permission));
  const visibleShortcuts = shortcuts.filter((shortcut) => can(shortcut[3]));

  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">Resumen</span>
          <h1>Panel principal</h1>
          <p>Administración central del negocio.</p>
        </div>
        {can('VENTAS.CREAR') && (
          <Link className="primary" href="/dashboard/pos">
            Nueva venta
          </Link>
        )}
      </div>
      {visibleCards.length > 0 && (
        <section className="summary-grid">
          {visibleCards.map((card, i) => (
            <Link className="metric metric-link" href={card.href} key={card.href}>
              <span>0{i + 1}</span>
              <h2>{card.title}</h2>
              <p>{card.text}</p>
              <small className="metric-action">Abrir módulo →</small>
            </Link>
          ))}
        </section>
      )}
      {visibleShortcuts.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Accesos rápidos</h2>
              <p>Los módulos que más utilizas, a un clic de distancia.</p>
            </div>
          </div>
          <div className="quick-grid">
            {visibleShortcuts.map(([href, title, text]) => (
              <Link className="quick-link" href={href} key={href}>
                <b>{title}</b>
                <small>{text}</small>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
