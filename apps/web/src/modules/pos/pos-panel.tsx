'use client';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Product = {
  id: string;
  sku: string;
  codigoBarras?: string;
  nombre: string;
  precioVenta: number;
  unidadMedidaCodigo: string;
  controlaLote: boolean;
};
type Presentation = { id: string; name: string; conversionFactor: number; salePrice: number };
type CartItem = Product & {
  quantity: number;
  presentationId?: string;
  presentationName?: string;
  conversionFactor: number;
  basePrice: number;
};
type PaymentMethod = {
  id: string;
  code: string;
  name: string;
  type: 'EFECTIVO' | 'TARJETA' | 'BILLETERA' | 'TRANSFERENCIA' | 'DEPOSITO' | 'CREDITO';
  requiresReference: boolean;
};
type Context = {
  priceLists: Array<{ id: string; name: string; isDefault: boolean }>;
  methods: PaymentMethod[];
  series: Array<{ voucherType: string; series: string }>;
  shifts: Array<{ id: string; cashRegister: string }>;
  warehouses: Array<{ id: string; name: string }>;
};
type Customer = { id: string; documentNumber?: string; name: string };
type Payment = {
  methodId: string;
  amount: number;
  reference: string;
  financialInstitution: string;
  lastFourDigits: string;
};
export function PosPanel() {
  const { branch } = useAuth();
  const searchRef = useRef<HTMLInputElement>(null);
  const [context, setContext] = useState<Context | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [presentations, setPresentations] = useState<Record<string, Presentation[]>>({});
  const [fefo, setFefo] = useState<
    Record<string, Array<{ lotNumber: string; expirationDate?: string; quantity: number }>>
  >({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [query, setQuery] = useState('');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [voucher, setVoucher] = useState('03');
  const [series, setSeries] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [priceList, setPriceList] = useState('');
  const [shift, setShift] = useState('');
  const [payments, setPayments] = useState<Payment[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!branch) return;
    apiFetch<{ data: Context }>(`/sales/context?branchId=${branch.id}`)
      .then(({ data }) => {
        setContext(data);
        setWarehouse(String(data.warehouses[0]?.id ?? ''));
        setPriceList(String(data.priceLists.find((x) => x.isDefault)?.id ?? data.priceLists[0]?.id ?? ''));
        setShift(String(data.shifts[0]?.id ?? ''));
        const s = data.series.find((x) => x.voucherType === '03');
        setSeries(s?.series ?? '');
      })
      .catch((e) => setNotice(reportError(e, 'PosPanel')));
  }, [branch]);
  const search = useCallback(
    async (q: string) => {
      if (!q.trim()) {
        setProducts([]);
        return;
      }
      try {
        const r = await apiFetch<{ data: Product[] }>(
          `/products?q=${encodeURIComponent(q)}&limit=20&priceListId=${priceList}`,
        );
        if (r.data.length === 1 && r.data[0].codigoBarras === q) {
          add(r.data[0]);
          setQuery('');
          setProducts([]);
        } else setProducts(r.data);
      } catch (e) {
        setNotice(reportError(e, 'PosPanel'));
      }
    },
    [priceList],
  );
  useEffect(() => {
    const t = setTimeout(() => search(query), 180);
    return () => clearTimeout(t);
  }, [query, search]);
  useEffect(() => {
    if (!customerQuery.trim()) {
      setCustomers([]);
      return;
    }
    const t = setTimeout(
      () =>
        apiFetch<{ data: Customer[] }>(`/customers?q=${encodeURIComponent(customerQuery)}`)
          .then((x) => setCustomers(x.data))
          .catch((e) => setNotice(reportError(e, 'PosPanel.customers'))),
      250,
    );
    return () => clearTimeout(t);
  }, [customerQuery]);
  async function add(p: Product) {
    if (!presentations[p.id]) {
      apiFetch<{ data: Presentation[] }>(`/pricing/products/${p.id}/presentations?priceListId=${priceList}`)
        .then((r) => setPresentations((x) => ({ ...x, [p.id]: r.data })))
        .catch((e) => setNotice(reportError(e, 'PosPanel.presentations')));
    }
    setCart((xs) => {
      const found = xs.find((x) => x.id === p.id && !x.presentationId);
      return found
        ? xs.map((x) => (x === found ? { ...x, quantity: x.quantity + 1 } : x))
        : [...xs, { ...p, quantity: 1, conversionFactor: 1, basePrice: Number(p.precioVenta) }];
    });
  }
  function selectPresentation(id: string, value: string) {
    setCart((rows) =>
      rows.map((x) => {
        if (x.id !== id) return x;
        const option = presentations[id]?.find((p) => p.id === value);
        return option
          ? {
              ...x,
              presentationId: option.id,
              presentationName: option.name,
              conversionFactor: Number(option.conversionFactor),
              precioVenta: Number(option.salePrice),
            }
          : {
              ...x,
              presentationId: undefined,
              presentationName: undefined,
              conversionFactor: 1,
              precioVenta: x.basePrice,
            };
      }),
    );
  }
  function quantity(id: string, value: number) {
    if (value <= 0) setCart((x) => x.filter((y) => y.id !== id));
    else setCart((x) => x.map((y) => (y.id === id ? { ...y, quantity: value } : y)));
  }
  useEffect(() => {
    if (!warehouse) return;
    for (const item of cart.filter((x) => x.controlaLote)) {
      const baseQuantity = item.quantity * item.conversionFactor;
      apiFetch<{ data: Array<{ lotNumber: string; expirationDate?: string; quantity: number }> }>(
        `/lots/fefo?warehouseId=${warehouse}&productId=${item.id}&quantity=${baseQuantity}`,
      )
        .then((r) => setFefo((x) => ({ ...x, [item.id]: r.data })))
        .catch(() => setFefo((x) => ({ ...x, [item.id]: [] })));
    }
  }, [cart, warehouse]);
  const total = useMemo(() => cart.reduce((a, x) => a + Number(x.precioVenta) * x.quantity, 0), [cart]);
  const paid = payments.reduce((a, x) => a + Number(x.amount || 0), 0);
  function addPayment() {
    const method = context?.methods[0];
    if (method)
      setPayments((x) => [
        ...x,
        {
          methodId: String(method.id),
          amount: Math.max(total - paid, 0),
          reference: '',
          financialInstitution: '',
          lastFourDigits: '',
        },
      ]);
  }
  function chooseVoucher(type: string) {
    setVoucher(type);
    setSeries(context?.series.find((x) => x.voucherType === type)?.series ?? '');
  }
  async function sell() {
    if (!branch || !cart.length || !warehouse || !shift || !series)
      return setNotice('Completa caja, almacén, serie y productos');
    if (voucher === '01' && customer?.documentNumber?.length !== 11)
      return setNotice('La factura requiere un cliente con RUC');
    if (Math.abs(paid - total) > 0.01) return setNotice('Los pagos deben coincidir con el total');
    for (const payment of payments) {
      const method = context?.methods.find((x) => String(x.id) === payment.methodId);
      if (!method) return setNotice('Selecciona un método de pago válido');
      if (!(Number(payment.amount) > 0)) return setNotice('Cada pago debe tener un importe mayor que cero');
      if (method.requiresReference && !payment.reference.trim())
        return setNotice(`Ingresa la referencia de la operación para ${method.name}`);
      if (payment.lastFourDigits && !/^\d{4}$/.test(payment.lastFourDigits))
        return setNotice('Los últimos 4 dígitos de la tarjeta deben ser numéricos');
    }
    setBusy(true);
    try {
      const result = await apiFetch<{ data: { id: string; voucherNumber: string } }>('/sales', {
        method: 'POST',
        headers: { 'idempotency-key': crypto.randomUUID() },
        body: JSON.stringify({
          branchId: Number(branch.id),
          warehouseId: Number(warehouse),
          priceListId: priceList ? Number(priceList) : null,
          cashShiftId: Number(shift),
          customerId: customer ? Number(customer.id) : null,
          voucherType: voucher,
          series,
          items: cart.map((x) => ({
            productId: Number(x.id),
            presentationId: x.presentationId ? Number(x.presentationId) : null,
            quantity: x.quantity,
            conversionFactor: x.conversionFactor,
            unitPrice: Number(x.precioVenta),
            discount: 0,
          })),
          payments: payments.map((x) => ({
            paymentMethodId: Number(x.methodId),
            amount: Number(x.amount),
            reference: x.reference.trim() || undefined,
            financialInstitution: x.financialInstitution.trim() || undefined,
            lastFourDigits: x.lastFourDigits || undefined,
          })),
        }),
      });
      setNotice(`Venta registrada: ${result.data.voucherNumber}`);
      setCart([]);
      setPayments([]);
      setCustomer(null);
      setQuery('');
      searchRef.current?.focus();
    } catch (e) {
      setNotice(reportError(e, 'PosPanel'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pos-page">
      <section className="pos-main">
        <div className="pos-header">
          <div>
            <span className="eyebrow">PUNTO DE VENTA</span>
            <h1>Nueva venta</h1>
          </div>
          <div className="pos-settings">
            <select
              value={priceList}
              onChange={(e) => {
                setPriceList(e.target.value);
                setCart([]);
                setPresentations({});
              }}
            >
              <option value="">Precio general</option>
              {context?.priceLists.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <select value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
              {context?.warehouses.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <select value={shift} onChange={(e) => setShift(e.target.value)}>
              <option value="">Turno de caja</option>
              {context?.shifts.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.cashRegister}
                </option>
              ))}
            </select>
          </div>
        </div>
        {notice && <div className="notice">{notice}</div>}
        <div className="product-search">
          <input
            ref={searchRef}
            autoFocus
            placeholder="Escanear código o buscar producto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {products.length > 0 && (
            <div className="search-results">
              {products.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    add(p);
                    setProducts([]);
                    setQuery('');
                  }}
                >
                  <span>
                    <b>{p.nombre}</b>
                    <small>
                      {p.sku} · {p.codigoBarras}
                    </small>
                  </span>
                  <strong>S/ {Number(p.precioVenta).toFixed(2)}</strong>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="cart-table">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Precio</th>
                <th>Importe</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cart.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.nombre}</b>
                    <small className="block">{x.sku}</small>
                    {x.controlaLote && (
                      <small className="fefo-allocation">
                        FEFO:{' '}
                        {(fefo[x.id] ?? [])
                          .map((l) => `${l.lotNumber} (${Number(l.quantity).toFixed(3)})`)
                          .join(' + ') || 'sin lote vigente suficiente'}
                      </small>
                    )}
                    {(presentations[x.id]?.length ?? 0) > 0 && (
                      <select
                        className="cart-presentation"
                        value={x.presentationId ?? ''}
                        onChange={(e) => selectPresentation(x.id, e.target.value)}
                      >
                        <option value="">Unidad base</option>
                        {presentations[x.id].map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · S/ {Number(p.salePrice).toFixed(2)}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={x.quantity}
                      onChange={(e) => quantity(x.id, e.target.valueAsNumber)}
                    />
                  </td>
                  <td>S/ {Number(x.precioVenta).toFixed(2)}</td>
                  <td>
                    <b>S/ {(Number(x.precioVenta) * x.quantity).toFixed(2)}</b>
                  </td>
                  <td>
                    <button className="close" onClick={() => quantity(x.id, 0)}>
                      ×
                    </button>
                  </td>
                </tr>
              ))}
              {!cart.length && (
                <tr>
                  <td colSpan={5} className="empty-cart">
                    Agrega productos para iniciar la venta
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <aside className="checkout">
        <div className="checkout-block">
          <label>Comprobante</label>
          <div className="voucher-tabs">
            {[
              ['03', 'Boleta'],
              ['01', 'Factura'],
              ['NV', 'Ticket'],
            ].map(([id, name]) => (
              <button className={voucher === id ? 'active' : ''} key={id} onClick={() => chooseVoucher(id)}>
                {name}
              </button>
            ))}
          </div>
          <select value={series} onChange={(e) => setSeries(e.target.value)}>
            {context?.series
              .filter((x) => x.voucherType === voucher)
              .map((x) => (
                <option key={x.series}>{x.series}</option>
              ))}
          </select>
        </div>
        <div className="checkout-block customer-search">
          <label>Cliente</label>
          {customer ? (
            <div className="selected-customer">
              <span>
                <b>{customer.name}</b>
                <small>{customer.documentNumber}</small>
              </span>
              <button onClick={() => setCustomer(null)}>×</button>
            </div>
          ) : (
            <>
              <input
                placeholder="DNI, RUC o nombre"
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
              />
              {customers.length > 0 && (
                <div className="customer-results">
                  {customers.map((x) => (
                    <button
                      key={x.id}
                      onClick={() => {
                        setCustomer(x);
                        setCustomers([]);
                        setCustomerQuery('');
                      }}
                    >
                      {x.name}
                      <small>{x.documentNumber}</small>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <div className="checkout-block">
          <div className="line">
            <span>Total</span>
            <strong>S/ {total.toFixed(2)}</strong>
          </div>
          <div className="line muted">
            <span>Pagado</span>
            <span>S/ {paid.toFixed(2)}</span>
          </div>
          <div className="line muted">
            <span>Pendiente</span>
            <span>S/ {Math.max(total - paid, 0).toFixed(2)}</span>
          </div>
        </div>
        <div className="checkout-block">
          <div className="panel-head">
            <label>Pagos</label>
            <button className="link" onClick={addPayment}>
              + Agregar
            </button>
          </div>
          {payments.map((p, i) => {
            const method = context?.methods.find((x) => String(x.id) === p.methodId);
            const showBank = method && ['TARJETA', 'TRANSFERENCIA', 'DEPOSITO'].includes(method.type);
            return (
              <div className="payment-row" key={i}>
                <select
                  value={p.methodId}
                  onChange={(e) =>
                    setPayments((x) => x.map((y, j) => (j === i ? { ...y, methodId: e.target.value } : y)))
                  }
                >
                  {context?.methods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Importe del pago"
                  type="number"
                  min="0"
                  step="0.01"
                  value={p.amount}
                  onChange={(e) =>
                    setPayments((x) =>
                      x.map((y, j) => (j === i ? { ...y, amount: e.target.valueAsNumber } : y)),
                    )
                  }
                />
                <button
                  type="button"
                  aria-label="Quitar pago"
                  onClick={() => setPayments((x) => x.filter((_, j) => j !== i))}
                >
                  ×
                </button>
                {method?.requiresReference && (
                  <input
                    className="payment-reference"
                    aria-label="Referencia de la operación"
                    placeholder="N.° de operación / voucher"
                    maxLength={100}
                    value={p.reference}
                    onChange={(e) =>
                      setPayments((x) => x.map((y, j) => (j === i ? { ...y, reference: e.target.value } : y)))
                    }
                  />
                )}
                {showBank && (
                  <input
                    className="payment-bank"
                    aria-label="Entidad financiera"
                    placeholder="Entidad financiera (opcional)"
                    maxLength={100}
                    value={p.financialInstitution}
                    onChange={(e) =>
                      setPayments((x) =>
                        x.map((y, j) => (j === i ? { ...y, financialInstitution: e.target.value } : y)),
                      )
                    }
                  />
                )}
                {method?.type === 'TARJETA' && (
                  <input
                    className="payment-digits"
                    aria-label="Últimos cuatro dígitos"
                    placeholder="Últimos 4"
                    inputMode="numeric"
                    maxLength={4}
                    value={p.lastFourDigits}
                    onChange={(e) =>
                      setPayments((x) =>
                        x.map((y, j) =>
                          j === i
                            ? { ...y, lastFourDigits: e.target.value.replace(/\D/g, '').slice(0, 4) }
                            : y,
                        ),
                      )
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
        <button className="sell-button" disabled={busy || !cart.length} onClick={sell}>
          {busy ? 'Procesando…' : `Cobrar S/ ${total.toFixed(2)}`}
        </button>
      </aside>
    </div>
  );
}
