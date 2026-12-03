'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Lot = {
  warehouseId: string;
  warehouse: string;
  productId: string;
  sku: string;
  product: string;
  lotId: string;
  lotNumber: string;
  manufactureDate?: string;
  expirationDate?: string;
  stock: number;
  daysToExpire?: number;
  status: string;
};
type Warehouse = { id: string; nombre: string };
export function LotsPanel() {
  const { branch, can } = useAuth();
  const [items, setItems] = useState<Lot[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouse, setWarehouse] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [waste, setWaste] = useState<Lot | null>(null);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const p = new URLSearchParams({ branchId: String(branch.id), status, q });
      if (warehouse) p.set('warehouseId', warehouse);
      const [l, w] = await Promise.all([
        apiFetch<{ data: Lot[] }>(`/lots?${p}`),
        apiFetch<{ data: Warehouse[] }>(`/inventory/warehouses?branchId=${branch.id}`),
      ]);
      setItems(l.data);
      setWarehouses(w.data);
    } catch (e) {
      setNotice(reportError(e, 'LotsPanel'));
    }
  }, [branch, warehouse, status, q]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  async function submitWaste(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branch || !waste) return;
    const d = new FormData(e.currentTarget);
    try {
      await apiFetch('/lots/waste', {
        method: 'POST',
        body: JSON.stringify({
          branchId: Number(branch.id),
          warehouseId: Number(waste.warehouseId),
          lotId: Number(waste.lotId),
          quantity: Number(d.get('quantity')),
          reason: d.get('reason'),
        }),
      });
      setWaste(null);
      setNotice('Merma registrada en kardex');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'LotsPanel'));
    }
  }
  const expired = items.filter((x) => x.status === 'VENCIDO').length;
  const soon = items.filter((x) => x.status === 'POR_VENCER').length;
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">TRAZABILIDAD</span>
          <h1>Lotes y vencimientos</h1>
          <p>Existencias por lote, alertas y orden de salida FEFO.</p>
        </div>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="summary-grid">
        <article className="metric">
          <span>LOTES ACTIVOS</span>
          <h2>{items.length}</h2>
        </article>
        <article className="metric">
          <span>POR VENCER</span>
          <h2>{soon}</h2>
          <p>Dentro de 30 días</p>
        </article>
        <article className="metric">
          <span>VENCIDOS</span>
          <h2 className={expired ? 'low-stock' : ''}>{expired}</h2>
        </article>
      </section>
      <section className="panel">
        <div className="history-filters lot-filters">
          <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
            <option value="">Todos los almacenes</option>
            {warehouses.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos los estados</option>
            <option value="VIGENTE">Vigentes</option>
            <option value="POR_VENCER">Por vencer</option>
            <option value="VENCIDO">Vencidos</option>
          </select>
          <input placeholder="Producto, SKU o lote" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Lote</th>
                <th>Almacén</th>
                <th>Vencimiento</th>
                <th>Días</th>
                <th>Stock</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={`${x.warehouseId}-${x.lotId}`}>
                  <td>
                    <b>{x.product}</b>
                    <small className="block">{x.sku}</small>
                  </td>
                  <td>{x.lotNumber}</td>
                  <td>{x.warehouse}</td>
                  <td>
                    {x.expirationDate
                      ? new Date(`${x.expirationDate}T12:00:00`).toLocaleDateString('es-PE')
                      : 'Sin fecha'}
                  </td>
                  <td>{x.daysToExpire ?? '—'}</td>
                  <td>{Number(x.stock).toFixed(3)}</td>
                  <td>
                    <span
                      className={
                        x.status === 'VIGENTE'
                          ? 'badge ok'
                          : x.status === 'VENCIDO'
                            ? 'badge expired'
                            : 'badge warning'
                      }
                    >
                      {x.status}
                    </span>
                  </td>
                  <td>
                    {can('LOTES.MERMA') && (
                      <button className="link" onClick={() => setWaste(x)}>
                        Merma
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="fefo-note">
          <b>FEFO habilitado</b>
          <span>
            Los lotes se ordenan por la fecha de vencimiento más próxima. Los vencidos no se incluyen en la
            recomendación de salida.
          </span>
        </div>
      </section>
      {waste && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={submitWaste}>
            <div className="panel-head">
              <div>
                <h2>Registrar merma</h2>
                <p>
                  {waste.product} · Lote {waste.lotNumber}
                </p>
              </div>
              <button type="button" className="close" onClick={() => setWaste(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Cantidad
                <input
                  name="quantity"
                  type="number"
                  min="0.001"
                  max={Number(waste.stock)}
                  step="0.001"
                  required
                />
              </label>
              <label className="span2">
                Motivo
                <input name="reason" minLength={5} placeholder="Vencimiento, deterioro, rotura..." required />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setWaste(null)}>
                Cancelar
              </button>
              <button className="danger-button">Registrar merma</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
