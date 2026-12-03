'use client';
import { useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
type Detail = {
  issuedAt: string;
  status: string;
  voucherType: string;
  serie: string;
  numero: string;
  customer: string;
  customerDocumentNumber?: string;
  customerAddress?: string;
  cashier: string;
  cashRegister: string;
  warehouse: string;
  taxableAmount: number;
  exemptAmount: number;
  unaffectedAmount: number;
  discount: number;
  tax: number;
  total: number;
  items: Array<{
    id: string;
    sku: string;
    description: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    total: number;
    unit: string;
    lots: Array<{ lotNumber: string; quantity: number }>;
  }>;
  payments: Array<{ id: string; method: string; amount: number; reference?: string }>;
};
export function PrintableReceipt({ id }: { id: string }) {
  const [sale, setSale] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    apiFetch<{ data: Detail }>(`/sales/${id}`)
      .then((x) => setSale(x.data))
      .catch((e) => setError(reportError(e, 'PrintableReceipt')));
  }, [id]);
  if (error)
    return (
      <div className="page">
        <div className="error">{error}</div>
      </div>
    );
  if (!sale) return <div className="loading">Preparando comprobante…</div>;
  return (
    <div className="print-page">
      <div className="print-actions">
        <button className="secondary" onClick={() => history.back()}>
          Volver
        </button>
        <button className="primary" onClick={() => window.print()}>
          Imprimir
        </button>
      </div>
      <article className="receipt">
        <header>
          <div>
            <span className="receipt-logo">AB</span>
            <h1>Comprobante interno</h1>
            <p>Sistema de ventas e inventario</p>
          </div>
          <div className="receipt-number">
            <b>{sale.voucherType}</b>
            <strong>
              {sale.serie}-{String(sale.numero).padStart(8, '0')}
            </strong>
            <span>{sale.status}</span>
          </div>
        </header>
        <section className="receipt-meta">
          <div>
            <b>Cliente</b>
            <span>{sale.customer || 'CLIENTE VARIOS'}</span>
            <small>{sale.customerDocumentNumber || 'Sin documento'}</small>
            <small>{sale.customerAddress}</small>
          </div>
          <div>
            <b>Fecha</b>
            <span>{new Date(sale.issuedAt).toLocaleString('es-PE')}</span>
            <small>Vendedor: {sale.cashier}</small>
            <small>Caja: {sale.cashRegister}</small>
          </div>
        </section>
        <table>
          <thead>
            <tr>
              <th>Descripción</th>
              <th>Cantidad</th>
              <th>P. unitario</th>
              <th>Descuento</th>
              <th>Importe</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((x) => (
              <tr key={x.id}>
                <td>
                  <b>{x.description}</b>
                  <small>{x.sku}</small>
                  {x.lots?.map((l) => (
                    <small key={l.lotNumber}>
                      Lote {l.lotNumber}: {Number(l.quantity).toFixed(3)}
                    </small>
                  ))}
                </td>
                <td>
                  {Number(x.quantity).toFixed(3)} {x.unit}
                </td>
                <td>S/ {Number(x.unitPrice).toFixed(2)}</td>
                <td>S/ {Number(x.discount).toFixed(2)}</td>
                <td>S/ {Number(x.total).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <section className="receipt-summary">
          <div>
            <h3>Pagos</h3>
            {sale.payments.map((x) => (
              <p key={x.id}>
                <span>
                  {x.method}
                  {x.reference ? ` · ${x.reference}` : ''}
                </span>
                <b>S/ {Number(x.amount).toFixed(2)}</b>
              </p>
            ))}
          </div>
          <div>
            <p>
              <span>Gravado</span>
              <b>S/ {Number(sale.taxableAmount).toFixed(2)}</b>
            </p>
            <p>
              <span>Exonerado</span>
              <b>S/ {Number(sale.exemptAmount).toFixed(2)}</b>
            </p>
            <p>
              <span>IGV</span>
              <b>S/ {Number(sale.tax).toFixed(2)}</b>
            </p>
            <p className="grand-total">
              <span>Total</span>
              <b>S/ {Number(sale.total).toFixed(2)}</b>
            </p>
          </div>
        </section>
        <footer>
          <p>Almacén: {sale.warehouse}</p>
          <b>Documento interno. No constituye comprobante electrónico SUNAT.</b>
        </footer>
      </article>
    </div>
  );
}
