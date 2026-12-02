import Link from 'next/link';
export default function Home() {
  return <main className="center"><section className="card"><span className="brand">AB</span><h1>Abarrotes POS</h1><p>Base técnica del sistema de ventas e inventario.</p><div className="actions"><Link className="primary" href="/login">Iniciar sesión</Link><Link className="secondary" href="/dashboard">Ver estructura</Link></div></section></main>;
}
