'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Row = Record<string, string | number | null>;
type Data = {
  summary: { sales: number; revenue: number; tax: number; discounts: number };
  daily: Array<{ date: string; sales: number; total: number }>;
  topProducts: Array<{ sku: string; product: string; quantity: number; total: number; margin: number }>;
  payments: Array<{ method: string; total: number; operations: number }>;
  stockAlerts: Array<{
    almacen: string;
    sku: string;
    product: string;
    stock: number;
    minimum: number;
    value: number;
  }>;
  cashClosings: Array<{
    register: string;
    closedAt: string;
    expected: number;
    counted: number;
    difference: number;
    cashier: string;
  }>;
  purchases: { purchases: number; total: number; payable: number };
};
export function ReportsDashboard() {
  const { branch } = useAuth();
  const [from, setFrom] = useState(() => new Date(new Date().setDate(1)).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<Data | null>(null);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const p = new URLSearchParams({ branchId: String(branch.id), from, to });
      const r = await apiFetch<{ data: Data }>(`/reports/dashboard?${p}`);
      setData(r.data);
    } catch (e) {
      setNotice(reportError(e, 'ReportsDashboard'));
    }
  }, [branch, from, to]);
  useEffect(() => {
    load();
  }, [load]);
  const maxDaily = useMemo(() => Math.max(...(data?.daily.map((x) => Number(x.total)) ?? [1]), 1), [data]);
  function exportCsv(name: string, rows: Row[]) {
    if (!rows.length) return;
    const keys = Object.keys(rows[0]);
    const clean = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => clean(r[k])).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}-${from}-${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">ANÁLISIS</span>
          <h1>Reportes operativos</h1>
          <p>Ventas, compras, inventario, pagos y caja.</p>
        </div>
        <div className="report-dates">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="summary-grid">
        <article className="metric">
          <span>VENTAS</span>
          <h2>{Number(data?.summary.sales ?? 0)}</h2>
          <p>S/ {Number(data?.summary.revenue ?? 0).toFixed(2)}</p>
        </article>
        <article className="metric">
          <span>IGV</span>
          <h2>S/ {Number(data?.summary.tax ?? 0).toFixed(2)}</h2>
          <p>Impuesto del periodo</p>
        </article>
        <article className="metric">
          <span>COMPRAS</span>
          <h2>S/ {Number(data?.purchases.total ?? 0).toFixed(2)}</h2>
          <p>{Number(data?.purchases.purchases ?? 0)} documentos</p>
        </article>
        <article className="metric">
          <span>CUENTAS POR PAGAR</span>
          <h2>S/ {Number(data?.purchases.payable ?? 0).toFixed(2)}</h2>
          <p>Saldo de proveedores</p>
        </article>
      </section>
      <div className="report-grid">
        <section className="panel report-chart">
          <div className="panel-head">
            <h2>Ventas por día</h2>
            <button
              className="link"
              onClick={() => exportCsv('ventas-diarias', (data?.daily ?? []) as unknown as Row[])}
            >
              CSV
            </button>
          </div>
          <div className="bars">
            {data?.daily.map((x) => (
              <div className="bar-row" key={x.date}>
                <span>
                  {new Date(`${x.date}T12:00:00`).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: 'short',
                  })}
                </span>
                <div>
                  <i style={{ width: `${(Number(x.total) / maxDaily) * 100}%` }}></i>
                </div>
                <b>S/ {Number(x.total).toFixed(2)}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Métodos de pago</h2>
            <button
              className="link"
              onClick={() => exportCsv('metodos-pago', (data?.payments ?? []) as unknown as Row[])}
            >
              CSV
            </button>
          </div>
          {data?.payments.map((x) => (
            <div className="line" key={x.method}>
              <span>
                {x.method}
                <small className="block">{x.operations} operaciones</small>
              </span>
              <b>S/ {Number(x.total).toFixed(2)}</b>
            </div>
          ))}
        </section>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Productos más vendidos</h2>
          <button
            className="link"
            onClick={() => exportCsv('productos-vendidos', (data?.topProducts ?? []) as unknown as Row[])}
          >
            Exportar CSV
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Ventas</th>
                <th>Margen estimado</th>
              </tr>
            </thead>
            <tbody>
              {data?.topProducts.map((x) => (
                <tr key={x.sku}>
                  <td>{x.sku}</td>
                  <td>
                    <b>{x.product}</b>
                  </td>
                  <td>{Number(x.quantity).toFixed(3)}</td>
                  <td>S/ {Number(x.total).toFixed(2)}</td>
                  <td>S/ {Number(x.margin).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="report-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>Alertas de stock</h2>
            <button
              className="link"
              onClick={() => exportCsv('stock-bajo', (data?.stockAlerts ?? []) as unknown as Row[])}
            >
              CSV
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Almacén</th>
                  <th>Stock</th>
                  <th>Mínimo</th>
                </tr>
              </thead>
              <tbody>
                {data?.stockAlerts.map((x) => (
                  <tr key={`${x.almacen}-${x.sku}`}>
                    <td>{x.product}</td>
                    <td>{x.almacen}</td>
                    <td className="low-stock">{Number(x.stock).toFixed(3)}</td>
                    <td>{Number(x.minimum).toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Diferencias de caja</h2>
            <button
              className="link"
              onClick={() => exportCsv('cierres-caja', (data?.cashClosings ?? []) as unknown as Row[])}
            >
              CSV
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Caja</th>
                  <th>Vendedor</th>
                  <th>Diferencia</th>
                </tr>
              </thead>
              <tbody>
                {data?.cashClosings.map((x, i) => (
                  <tr key={i}>
                    <td>
                      {x.register}
                      <small className="block">{new Date(x.closedAt).toLocaleDateString('es-PE')}</small>
                    </td>
                    <td>{x.cashier}</td>
                    <td className={Number(x.difference) !== 0 ? 'low-stock' : ''}>
                      S/ {Number(x.difference).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
