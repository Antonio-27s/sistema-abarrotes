'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Warehouse = { id: string; codigo: string; nombre: string; activo: boolean };
type Stock = {
  warehouseId: string;
  warehouse: string;
  productId: string;
  sku: string;
  product: string;
  unit: string;
  currentStock: number;
  availableStock: number;
  averageCost: number;
  minimumStock: number;
  stockValue: number;
};
export function InventoryPanel() {
  const { branch, can } = useAuth();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stock, setStock] = useState<Stock[]>([]);
  const [warehouse, setWarehouse] = useState('');
  const [adjust, setAdjust] = useState<Stock | null>(null);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const [w, s] = await Promise.all([
        apiFetch<{ data: Warehouse[] }>(`/inventory/warehouses?branchId=${branch.id}`),
        apiFetch<{ data: Stock[] }>(
          `/inventory/stock?branchId=${branch.id}${warehouse ? `&warehouseId=${warehouse}` : ''}`,
        ),
      ]);
      setWarehouses(w.data);
      setStock(s.data);
    } catch (e) {
      setNotice(reportError(e, 'InventoryPanel'));
    }
  }, [branch, warehouse]);
  useEffect(() => {
    load();
  }, [load]);
  async function saveAdjustment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!adjust || !branch) return;
    const d = new FormData(e.currentTarget);
    try {
      await apiFetch('/inventory/adjustments', {
        method: 'POST',
        body: JSON.stringify({
          branchId: Number(branch.id),
          warehouseId: Number(adjust.warehouseId),
          productId: Number(adjust.productId),
          nature: d.get('nature'),
          quantity: Number(d.get('quantity')),
          cost: Number(d.get('cost')),
          reason: d.get('reason'),
        }),
      });
      setAdjust(null);
      setNotice('Ajuste registrado');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'InventoryPanel'));
    }
  }
  async function addWarehouse() {
    if (!branch) return;
    const name = prompt('Nombre del almacén');
    if (!name) return;
    const code = prompt('Código del almacén', 'ALM-01');
    if (!code) return;
    try {
      await apiFetch('/inventory/warehouses', {
        method: 'POST',
        body: JSON.stringify({ branchId: Number(branch.id), codigo: code, nombre: name }),
      });
      await load();
    } catch (e) {
      setNotice(reportError(e, 'InventoryPanel'));
    }
  }
  const value = stock.reduce((a, x) => a + Number(x.stockValue), 0);
  const low = stock.filter((x) => Number(x.currentStock) <= Number(x.minimumStock)).length;
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">INVENTARIO</span>
          <h1>Existencias</h1>
          <p>Stock disponible, valorización y ajustes.</p>
        </div>
        {can('ALMACENES.EDITAR') && (
          <button className="secondary" onClick={addWarehouse}>
            Nuevo almacén
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="summary-grid">
        <article className="metric">
          <span>VALORIZACIÓN</span>
          <h2>S/ {value.toFixed(2)}</h2>
          <p>Costo total del stock filtrado.</p>
        </article>
        <article className="metric">
          <span>ALERTAS</span>
          <h2>{low}</h2>
          <p>Productos en stock mínimo.</p>
        </article>
        <article className="metric">
          <span>ALMACENES</span>
          <h2>{warehouses.length}</h2>
          <p>En la sucursal activa.</p>
        </article>
      </section>
      <section className="panel inventory-table">
        <div className="toolbar">
          <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
            <option value="">Todos los almacenes</option>
            {warehouses.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Almacén</th>
                <th>Stock</th>
                <th>Disponible</th>
                <th>Costo promedio</th>
                <th>Valor</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {stock.map((x, i) => (
                <tr key={`${x.warehouseId}-${x.productId}-${i}`}>
                  <td>
                    <b>{x.product}</b>
                    <small className="block">{x.sku}</small>
                  </td>
                  <td>{x.warehouse}</td>
                  <td className={Number(x.currentStock) <= Number(x.minimumStock) ? 'low-stock' : ''}>
                    {Number(x.currentStock).toFixed(3)} {x.unit}
                  </td>
                  <td>{Number(x.availableStock).toFixed(3)}</td>
                  <td>S/ {Number(x.averageCost).toFixed(4)}</td>
                  <td>S/ {Number(x.stockValue).toFixed(2)}</td>
                  <td>
                    {can('INVENTARIO.AJUSTAR') && (
                      <button className="link" onClick={() => setAdjust(x)}>
                        Ajustar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {adjust && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={saveAdjustment}>
            <div className="panel-head">
              <div>
                <h2>Ajustar inventario</h2>
                <p>
                  {adjust.product} · {adjust.warehouse}
                </p>
              </div>
              <button type="button" className="close" onClick={() => setAdjust(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Movimiento
                <select name="nature">
                  <option value="E">Entrada</option>
                  <option value="S">Salida</option>
                </select>
              </label>
              <label>
                Cantidad
                <input name="quantity" type="number" min="0.001" step="0.001" required />
              </label>
              <label>
                Costo unitario
                <input
                  name="cost"
                  type="number"
                  min="0"
                  step="0.000001"
                  defaultValue={Number(adjust.averageCost)}
                />
              </label>
              <label className="span2">
                Motivo
                <input name="reason" minLength={5} required />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setAdjust(null)}>
                Cancelar
              </button>
              <button className="primary">Registrar ajuste</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
