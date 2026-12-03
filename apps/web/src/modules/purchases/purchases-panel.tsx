'use client';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Purchase = {
  id: string;
  issueDate: string;
  voucherType: string;
  series: string;
  number: string;
  supplier: string;
  total: number;
  balance: number;
  status: string;
  warehouse: string;
};
type Option = {
  id: string;
  nombre?: string;
  razonSocial?: string;
  sku?: string;
  precioCompraReferencia?: number;
  controlaLote?: boolean;
};
type Line = {
  productId: string;
  quantity: number;
  unitCost: number;
  discount: number;
  lotNumber: string;
  manufactureDate: string;
  expirationDate: string;
};
type PaymentMethod = { id: string; name: string; requiresReference: boolean };
type Payment = { methodId: string; amount: number; reference: string };
const emptyLine = (): Line => ({
  productId: '',
  quantity: 1,
  unitCost: 0,
  discount: 0,
  lotNumber: '',
  manufactureDate: '',
  expirationDate: '',
});
export function PurchasesPanel() {
  const { branch, can } = useAuth();
  const [items, setItems] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const [p, s, pr, w, pm] = await Promise.all([
        apiFetch<{ data: Purchase[] }>(`/purchases?branchId=${branch.id}`),
        apiFetch<{ data: Option[] }>('/suppliers'),
        apiFetch<{ data: Option[] }>('/products?limit=200'),
        apiFetch<{ data: Option[] }>(`/inventory/warehouses?branchId=${branch.id}`),
        apiFetch<{ data: PaymentMethod[] }>('/purchases/payment-methods'),
      ]);
      setItems(p.data);
      setSuppliers(s.data);
      setProducts(pr.data);
      setWarehouses(w.data);
      setMethods(pm.data);
    } catch (e) {
      setNotice(reportError(e, 'PurchasesPanel'));
    }
  }, [branch]);
  useEffect(() => {
    load();
  }, [load]);
  const subtotal = useMemo(
    () => lines.reduce((a, x) => a + x.quantity * x.unitCost - x.discount, 0),
    [lines],
  );
  function update(index: number, key: keyof Line, value: string | number) {
    setLines((xs) => xs.map((x, i) => (i === index ? { ...x, [key]: value } : x)));
  }
  function remove(index: number) {
    setLines((xs) => (xs.length === 1 ? xs : xs.filter((_, i) => i !== index)));
  }
  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branch) return;
    const d = new FormData(e.currentTarget);
    for (const payment of payments) {
      const method = methods.find((x) => String(x.id) === payment.methodId);
      if (!method) return setNotice('Selecciona un método de pago válido');
      if (!(Number(payment.amount) > 0)) return setNotice('Cada pago debe tener un importe mayor que cero');
      if (method.requiresReference && !payment.reference.trim())
        return setNotice(`Ingresa la referencia de la operación para ${method.name}`);
    }
    try {
      await apiFetch('/purchases', {
        method: 'POST',
        headers: { 'idempotency-key': crypto.randomUUID() },
        body: JSON.stringify({
          branchId: Number(branch.id),
          warehouseId: Number(d.get('warehouseId')),
          supplierId: Number(d.get('supplierId')),
          voucherType: d.get('voucherType'),
          series: d.get('series'),
          number: d.get('number'),
          issueDate: d.get('issueDate'),
          details: lines.map((x) => ({
            productId: Number(x.productId),
            quantity: Number(x.quantity),
            unitCost: Number(x.unitCost),
            discount: Number(x.discount),
            lotNumber: x.lotNumber || undefined,
            manufactureDate: x.manufactureDate || undefined,
            expirationDate: x.expirationDate || undefined,
          })),
          payments: payments.map((x) => ({
            paymentMethodId: Number(x.methodId),
            amount: Number(x.amount),
            reference: x.reference.trim() || undefined,
          })),
        }),
      });
      setOpen(false);
      setLines([emptyLine()]);
      setPayments([]);
      setNotice('Compra registrada e inventario actualizado');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'PurchasesPanel'));
    }
  }
  async function cancel(item: Purchase) {
    const reason = prompt('Motivo de anulación');
    if (!reason) return;
    try {
      await apiFetch(`/purchases/${item.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      await load();
    } catch (e) {
      setNotice(reportError(e, 'PurchasesPanel'));
    }
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">ABASTECIMIENTO</span>
          <h1>Compras</h1>
          <p>Ingreso de mercadería y actualización automática de costos y stock.</p>
        </div>
        {can('COMPRAS.CREAR') && (
          <button className="primary" onClick={() => setOpen(true)}>
            Registrar compra
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Comprobante</th>
                <th>Proveedor</th>
                <th>Almacén</th>
                <th>Total</th>
                <th>Saldo</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id}>
                  <td>{new Date(x.issueDate).toLocaleDateString('es-PE')}</td>
                  <td>
                    <b>
                      {x.series}-{x.number}
                    </b>
                  </td>
                  <td>{x.supplier}</td>
                  <td>{x.warehouse}</td>
                  <td>S/ {Number(x.total).toFixed(2)}</td>
                  <td>S/ {Number(x.balance).toFixed(2)}</td>
                  <td>
                    <span className={x.status === 'REGISTRADA' ? 'badge ok' : 'badge'}>{x.status}</span>
                  </td>
                  <td>
                    {x.status === 'REGISTRADA' && can('COMPRAS.ANULAR') && (
                      <button className="link danger" onClick={() => cancel(x)}>
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {open && (
        <div className="modal-backdrop">
          <form className="modal purchase-modal" onSubmit={register}>
            <div className="panel-head">
              <h2>Registrar compra</h2>
              <button type="button" className="close" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Proveedor
                <select name="supplierId" required>
                  <option value="">Seleccionar</option>
                  {suppliers.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.razonSocial}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Almacén
                <select name="warehouseId" required>
                  <option value="">Seleccionar</option>
                  {warehouses.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tipo
                <select name="voucherType">
                  <option value="01">Factura</option>
                  <option value="03">Boleta</option>
                  <option value="NV">Nota de venta</option>
                </select>
              </label>
              <label>
                Fecha
                <input
                  name="issueDate"
                  type="date"
                  defaultValue={new Date().toISOString().slice(0, 10)}
                  required
                />
              </label>
              <label>
                Serie
                <input name="series" required />
              </label>
              <label>
                Número
                <input name="number" required />
              </label>
            </div>
            <h3>Productos</h3>
            <div className="purchase-lines">
              {lines.map((line, index) => (
                <div className="purchase-line" key={index}>
                  <select
                    value={line.productId}
                    onChange={(e) => {
                      update(index, 'productId', e.target.value);
                      const p = products.find((x) => String(x.id) === e.target.value);
                      if (p) update(index, 'unitCost', Number(p.precioCompraReferencia || 0));
                    }}
                    required
                  >
                    <option value="">Producto</option>
                    {products.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.sku} · {x.nombre}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Cantidad"
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={line.quantity}
                    onChange={(e) => update(index, 'quantity', e.target.valueAsNumber)}
                    required
                  />
                  <input
                    aria-label="Costo"
                    type="number"
                    min="0"
                    step="0.000001"
                    value={line.unitCost}
                    onChange={(e) => update(index, 'unitCost', e.target.valueAsNumber)}
                    required
                  />
                  <input
                    aria-label="Descuento"
                    placeholder="Descuento"
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.discount}
                    onChange={(e) => update(index, 'discount', e.target.valueAsNumber || 0)}
                  />
                  <input
                    aria-label="Lote"
                    placeholder="Lote"
                    value={line.lotNumber}
                    onChange={(e) => update(index, 'lotNumber', e.target.value)}
                  />
                  <input
                    aria-label="Fecha de fabricación"
                    title="Fecha de fabricación"
                    type="date"
                    value={line.manufactureDate}
                    onChange={(e) => update(index, 'manufactureDate', e.target.value)}
                  />
                  <input
                    aria-label="Vencimiento"
                    title="Fecha de vencimiento"
                    type="date"
                    value={line.expirationDate}
                    onChange={(e) => update(index, 'expirationDate', e.target.value)}
                  />
                  <button type="button" className="close" onClick={() => remove(index)}>
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="secondary" onClick={() => setLines((x) => [...x, emptyLine()])}>
              Agregar producto
            </button>
            <div className="panel-head purchase-payments-head">
              <div>
                <h3>Pagos de la compra</h3>
                <p>Opcional. Lo no pagado quedará como saldo pendiente del proveedor.</p>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  const method = methods[0];
                  if (method)
                    setPayments((x) => [...x, { methodId: String(method.id), amount: 0, reference: '' }]);
                }}
                disabled={!methods.length}
              >
                + Agregar pago
              </button>
            </div>
            {payments.map((payment, index) => {
              const method = methods.find((x) => String(x.id) === payment.methodId);
              return (
                <div className="payment-row" key={index}>
                  <select
                    aria-label="Método de pago"
                    value={payment.methodId}
                    onChange={(e) =>
                      setPayments((rows) =>
                        rows.map((row, i) => (i === index ? { ...row, methodId: e.target.value } : row)),
                      )
                    }
                  >
                    {methods.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Importe pagado"
                    type="number"
                    min="0"
                    step="0.01"
                    value={payment.amount}
                    onChange={(e) =>
                      setPayments((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, amount: e.target.valueAsNumber } : row,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label="Quitar pago"
                    onClick={() => setPayments((rows) => rows.filter((_, i) => i !== index))}
                  >
                    ×
                  </button>
                  {method?.requiresReference && (
                    <input
                      className="payment-reference"
                      aria-label="Referencia del pago"
                      placeholder="N.° de operación / voucher"
                      maxLength={100}
                      value={payment.reference}
                      onChange={(e) =>
                        setPayments((rows) =>
                          rows.map((row, i) => (i === index ? { ...row, reference: e.target.value } : row)),
                        )
                      }
                    />
                  )}
                </div>
              );
            })}
            <div className="purchase-total">
              <span>Subtotal sin IGV</span>
              <b>S/ {subtotal.toFixed(2)}</b>
              <small>El IGV y total definitivo serán calculados por PostgreSQL.</small>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button className="primary">Registrar compra</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
