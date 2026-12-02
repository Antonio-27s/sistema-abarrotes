import Link from 'next/link';

const cards = [
  {
    href: '/dashboard/pos',
    title: 'Punto de venta',
    text: 'Registra ventas, aplica FEFO y emite comprobantes internos.',
  },
  {
    href: '/dashboard/inventario',
    title: 'Inventario',
    text: 'Consulta stock, kardex, valorización y transferencias.',
  },
  {
    href: '/dashboard/compras',
    title: 'Compras',
    text: 'Gestiona proveedores, recepciones, lotes y pagos.',
  },
  {
    href: '/dashboard/reportes',
    title: 'Reportes',
    text: 'Analiza ventas, compras, caja y alertas operativas.',
  },
];

const shortcuts = [
  ['/dashboard/productos', 'Productos', 'Catálogo, precios e impuestos'],
  ['/dashboard/lotes', 'Lotes', 'Vencimientos, mermas y FEFO'],
  ['/dashboard/transferencias', 'Transferencias', 'Despacho y recepción'],
  ['/dashboard/caja', 'Caja y turnos', 'Apertura, arqueo y cierre'],
  ['/dashboard/usuarios', 'Usuarios', 'Accesos, roles y sucursales'],
  ['/dashboard/configuracion', 'Configuración', 'Empresa, sucursales y almacenes'],
];

export default function DashboardPage() {
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">Resumen</span>
          <h1>Panel principal</h1>
          <p>Administración central del negocio.</p>
        </div>
        <Link className="primary" href="/dashboard/pos">
          Nueva venta
        </Link>
      </div>
      <section className="summary-grid">
        {cards.map((card, i) => (
          <Link className="metric metric-link" href={card.href} key={card.href}>
            <span>0{i + 1}</span>
            <h2>{card.title}</h2>
            <p>{card.text}</p>
            <small className="metric-action">Abrir módulo →</small>
          </Link>
        ))}
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Accesos rápidos</h2>
            <p>Los módulos que más utilizas, a un clic de distancia.</p>
          </div>
        </div>
        <div className="quick-grid">
          {shortcuts.map(([href, title, text]) => (
            <Link className="quick-link" href={href} key={href}>
              <b>{title}</b>
              <small>{text}</small>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
