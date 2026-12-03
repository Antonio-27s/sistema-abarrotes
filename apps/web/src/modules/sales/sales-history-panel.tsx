'use client';
import { useCallback, useEffect, useState } from 'react';
import { apiBlob, apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
import { ReturnDialog } from './return-dialog';
type Sale = {
  id: string;
  issuedAt: string;
  status: string;
  voucherType: string;
  serie: string;
  numero: string;
  customer: string;
  cashier: string;
  total: number;
  paid: number;
  balance: number;
};
type Detail = Sale & {
  taxableAmount: number;
  exemptAmount: number;
  unaffectedAmount: number;
  discount: number;
  tax: number;
  warehouse: string;
  cashRegister: string;
  customerDocumentNumber?: string;
  customerAddress?: string;
  items: Array<{
    id: string;
    sku: string;
    description: string;
    quantity: number;
    returned: number;
    unitPrice: number;
    discount: number;
    tax: number;
    total: number;
    unit: string;
    lots: Array<{ lotNumber: string; expirationDate?: string; quantity: number }>;
  }>;
  returns: Array<{ id: string; date: string; reason: string; total: number; serie: string; numero: string }>;
  payments: Array<{ id: string; method: string; amount: number; reference?: string; status: string }>;
};
export function SalesHistoryPanel() {
  const { branch, can } = useAuth();
  const [items, setItems] = useState<Sale[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState(() => new Date(new Date().setDate(1)).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const p = new URLSearchParams({ branchId: String(branch.id), from, to, q: query, status });
      const r = await apiFetch<{ data: Sale[] }>(`/sales?${p}`);
      setItems(r.data);
    } catch (e) {
      setNotice(reportError(e, 'SalesHistoryPanel'));
    }
  }, [branch, from, to, query, status]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  async function open(id: string) {
    try {
      const r = await apiFetch<{ data: Detail }>(`/sales/${id}`);
      setDetail(r.data);
    } catch (e) {
      setNotice(reportError(e, 'SalesHistoryPanel'));
    }
  }
  async function cancel() {
    if (!detail) return;
    const reason = prompt('Motivo de anulación');
    if (!reason) return;
    try {
      await apiFetch(`/sales/${detail.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      setDetail(null);
      setNotice('Venta anulada');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'SalesHistoryPanel'));
    }
  }
  async function downloadPdf() {
    if (!detail) return;
    try {
      const blob = await apiBlob(`/sales/${detail.id}/receipt.pdf`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${detail.serie}-${detail.numero}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setNotice(reportError(e, 'SalesHistoryPanel'));
    }
  }
  const total = items.filter((x) => x.status === 'EMITIDA').reduce((a, x) => a + Number(x.total), 0);
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">VENTAS</span>
          <h1>Historial de ventas</h1>
          <p>Consulta comprobantes, productos y pagos registrados.</p>
        </div>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="summary-grid">
        <article className="metric">
          <span>VENTAS EMITIDAS</span>
          <h2>{items.filter((x) => x.status === 'EMITIDA').length}</h2>
        </article>
        <article className="metric">
          <span>TOTAL DEL PERIODO</span>
          <h2>S/ {total.toFixed(2)}</h2>
        </article>
        <article className="metric">
          <span>ANULADAS</span>
          <h2>{items.filter((x) => x.status === 'ANULADA').length}</h2>
        </article>
      </section>
      <section className="panel sales-history">
        <div className="history-filters">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <input
            placeholder="Comprobante o cliente"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            <option value="EMITIDA">Emitidas</option>
            <option value="DEVUELTA_PARCIAL">Devolución parcial</option>
            <option value="DEVUELTA_TOTAL">Devolución total</option>
            <option value="ANULADA">Anuladas</option>
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Comprobante</th>
                <th>Cliente</th>
                <th>Vendedor</th>
                <th>Pagado</th>
                <th>Total</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id}>
                  <td>{new Date(x.issuedAt).toLocaleString('es-PE')}</td>
                  <td>
                    <b>
                      {x.serie}-{String(x.numero).padStart(8, '0')}
                    </b>
                  </td>
                  <td>{x.customer}</td>
                  <td>{x.cashier}</td>
                  <td>S/ {Number(x.paid).toFixed(2)}</td>
                  <td>
                    <b>S/ {Number(x.total).toFixed(2)}</b>
                  </td>
                  <td>
                    <span className={x.status === 'EMITIDA' ? 'badge ok' : 'badge'}>{x.status}</span>
                  </td>
                  <td>
                    <button className="link" onClick={() => open(x.id)}>
                      Ver detalle
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {detail && (
        <div className="modal-backdrop">
          <div className="modal sale-detail">
            <div className="panel-head">
              <div>
                <span className="eyebrow">{detail.voucherType}</span>
                <h2>
                  {detail.serie}-{String(detail.numero).padStart(8, '0')}
                </h2>
                <p>
                  {new Date(detail.issuedAt).toLocaleString('es-PE')} · {detail.cashier}
                </p>
              </div>
              <button className="close" onClick={() => setDetail(null)}>
                ×
              </button>
            </div>
            <div className="sale-customer">
              <b>{detail.customer}</b>
              <span>{detail.customerDocumentNumber || 'Sin documento'}</span>
              <small>{detail.customerAddress}</small>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Precio</th>
                    <th>Desc.</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <b>{x.description}</b>
                        <small className="block">{x.sku}</small>
                        {x.lots?.map((l) => (
                          <small className="block lot-trace" key={l.lotNumber}>
                            Lote {l.lotNumber}: {Number(l.quantity).toFixed(3)}
                          </small>
                        ))}
                      </td>
                      <td>
                        {Number(x.quantity).toFixed(3)} {x.unit}
                      </td>
                      <td>S/ {Number(x.unitPrice).toFixed(2)}</td>
                      <td>S/ {Number(x.discount).toFixed(2)}</td>
                      <td>
                        <b>S/ {Number(x.total).toFixed(2)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sale-bottom">
              <div>
                <h3>Pagos</h3>
                {detail.payments.map((x) => (
                  <div className="line" key={x.id}>
                    <span>
                      {x.method}
                      {x.reference ? ` · ${x.reference}` : ''}
                    </span>
                    <b>S/ {Number(x.amount).toFixed(2)}</b>
                  </div>
                ))}
              </div>
              <div className="sale-totals">
                <div className="line">
                  <span>Gravado</span>
                  <span>S/ {Number(detail.taxableAmount).toFixed(2)}</span>
                </div>
                <div className="line">
                  <span>IGV</span>
                  <span>S/ {Number(detail.tax).toFixed(2)}</span>
                </div>
                <div className="line total">
                  <span>Total</span>
                  <b>S/ {Number(detail.total).toFixed(2)}</b>
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setDetail(null)}>
                Cerrar
              </button>
              <button
                className="secondary"
                onClick={() => window.open(`/dashboard/ventas/${detail.id}/imprimir`, '_blank')}
              >
                Imprimir
              </button>
              <button className="primary" onClick={downloadPdf}>
                Descargar PDF
              </button>
              {can('VENTAS.DEVOLVER') && ['EMITIDA', 'DEVUELTA_PARCIAL'].includes(detail.status) && (
                <button className="secondary" onClick={() => setReturnOpen(true)}>
                  Devolver productos
                </button>
              )}
              {can('VENTAS.ANULAR') && detail.status === 'EMITIDA' && (
                <button className="danger-button" onClick={cancel}>
                  Anular venta
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {returnOpen && detail && (
        <ReturnDialog
          sale={detail}
          onClose={() => setReturnOpen(false)}
          onDone={async () => {
            setReturnOpen(false);
            await open(detail.id);
            await load();
            setNotice('Devolución registrada');
          }}
        />
      )}
    </div>
  );
}
