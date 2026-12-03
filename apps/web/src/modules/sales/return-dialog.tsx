'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Item = { id: string; description: string; quantity: number; returned: number; total: number };
type Sale = { id: string; items: Item[] };
type Context = {
  methods: Array<{ id: string; name: string; requiresReference: boolean }>;
  shifts: Array<{ id: string; cashRegister: string }>;
  series: Array<{ voucherType: string; series: string }>;
};
export function ReturnDialog({
  sale,
  onClose,
  onDone,
}: {
  sale: Sale;
  onClose: () => void;
  onDone: () => void;
}) {
  const { branch } = useAuth();
  const [context, setContext] = useState<Context | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState('');
  const [series, setSeries] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [shift, setShift] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!branch) return;
    apiFetch<{ data: Context }>(`/sales/context?branchId=${branch.id}`)
      .then((x) => {
        setContext(x.data);
        setSeries(x.data.series.find((s) => s.voucherType === '07')?.series ?? '');
        setMethod(String(x.data.methods[0]?.id ?? ''));
        setShift(String(x.data.shifts[0]?.id ?? ''));
      })
      .catch((e) => setError(reportError(e, 'ReturnDialog.context')));
  }, [branch]);
  const amount = useMemo(
    () =>
      sale.items.reduce(
        (sum, x) => sum + ((quantities[x.id] || 0) * Number(x.total)) / Number(x.quantity),
        0,
      ),
    [sale, quantities],
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    const items = sale.items
      .filter((x) => (quantities[x.id] || 0) > 0)
      .map((x) => ({ saleDetailId: Number(x.id), quantity: quantities[x.id] }));
    if (!items.length) return;
    const selectedMethod = context?.methods.find((x) => String(x.id) === method);
    if (selectedMethod?.requiresReference && !reference.trim()) {
      setError(`Ingresa la referencia de la operación para ${selectedMethod.name}`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/sales/${sale.id}/returns`, {
        method: 'POST',
        body: JSON.stringify({
          reason,
          series,
          items,
          refunds: [
            {
              paymentMethodId: Number(method),
              cashShiftId: Number(shift),
              amount: Number(amount.toFixed(2)),
              reference: reference.trim() || undefined,
            },
          ],
        }),
      });
      onDone();
    } catch (e) {
      setError(reportError(e, 'ReturnDialog.submit'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-backdrop">
      <form className="modal wide" onSubmit={submit}>
        <div className="panel-head">
          <div>
            <h2>Registrar devolución</h2>
            <p>Se generará una nota de crédito interna.</p>
          </div>
          <button type="button" className="close" onClick={onClose}>
            ×
          </button>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Vendido</th>
                <th>Devuelto</th>
                <th>Disponible</th>
                <th>Devolver</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((x) => {
                const available = Number(x.quantity) - Number(x.returned || 0);
                return (
                  <tr key={x.id}>
                    <td>{x.description}</td>
                    <td>{Number(x.quantity).toFixed(3)}</td>
                    <td>{Number(x.returned || 0).toFixed(3)}</td>
                    <td>{available.toFixed(3)}</td>
                    <td>
                      <input
                        className="qty-input"
                        type="number"
                        min="0"
                        max={available}
                        step="0.001"
                        value={quantities[x.id] || 0}
                        onChange={(e) =>
                          setQuantities((q) => ({ ...q, [x.id]: e.target.valueAsNumber || 0 }))
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="form-grid return-fields">
          <label>
            Motivo
            <input value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} required />
          </label>
          <label>
            Serie nota de crédito
            <select value={series} onChange={(e) => setSeries(e.target.value)} required>
              <option value="">Configurar serie 07</option>
              {context?.series
                .filter((x) => x.voucherType === '07')
                .map((x) => (
                  <option key={x.series}>{x.series}</option>
                ))}
            </select>
          </label>
          <label>
            Método de reembolso
            <select value={method} onChange={(e) => setMethod(e.target.value)} required>
              {context?.methods.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          {context?.methods.find((x) => String(x.id) === method)?.requiresReference && (
            <label>
              Referencia del reembolso
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="N.° de operación / voucher"
                maxLength={100}
                required
              />
            </label>
          )}
          <label>
            Turno para reembolso
            <select value={shift} onChange={(e) => setShift(e.target.value)} required>
              <option value="">Turno abierto</option>
              {context?.shifts.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.cashRegister}
                </option>
              ))}
            </select>
          </label>
          <label>
            Total devolución
            <input value={`S/ ${amount.toFixed(2)}`} readOnly />
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary" disabled={busy || amount <= 0}>
            {busy ? 'Procesando…' : 'Confirmar devolución'}
          </button>
        </div>
      </form>
    </div>
  );
}
