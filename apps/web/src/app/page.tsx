import Link from 'next/link';

export default function Home() {
  return (
    <main className="center">
      <section className="card home-card">
        <span className="brand">AB</span>
        <span className="eyebrow">Sistema integral</span>
        <h1>Abarrotes POS</h1>
        <p>
          Ventas, inventario, compras, caja y reportes en una sola plataforma, diseñada para la operación
          diaria de tu negocio.
        </p>
        <div className="actions">
          <Link className="primary" href="/login">
            Iniciar sesión
          </Link>
          <Link className="secondary" href="/dashboard">
            Ver panel
          </Link>
        </div>
        <div className="home-meta">
          <span>
            <b>POS + FEFO</b>
            <small>Venta ágil y trazable</small>
          </span>
          <span>
            <b>Multi-sucursal</b>
            <small>Control por almacén</small>
          </span>
          <span>
            <b>Tiempo real</b>
            <small>Stock y caja al día</small>
          </span>
        </div>
      </section>
    </main>
  );
}
