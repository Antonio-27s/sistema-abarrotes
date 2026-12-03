'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Register = {
  id: string;
  code: string;
  name: string;
  active: boolean;
  openShiftId?: string;
  openedAt?: string;
  openingAmount?: number;
};
type Detail = {
  summary?: {
    id: string;
    openedAt: string;
    openingAmount: number;
    income: number;
    expense: number;
    expected: number;
  };
  movements: Array<{
    id: string;
    fecha: string;
    type: string;
    concept: string;
    amount: number;
    user: string;
  }>;
};
export function CashPanel() {
  const { branch, can } = useAuth();
  const [registers, setRegisters] = useState<Register[]>([]);
  const [selected, setSelected] = useState<Register | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [dialog, setDialog] = useState<'open' | 'movement' | 'close' | null>(null);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const r = await apiFetch<{ data: Register[] }>(`/cash/registers?branchId=${branch.id}`);
      setRegisters(r.data);
      const active = r.data.find((x) => x.openShiftId);
      setSelected((x) => (x ? (r.data.find((y) => y.id === x.id) ?? active ?? null) : (active ?? null)));
    } catch (e) {
      setNotice(reportError(e, 'CashPanel'));
    }
  }, [branch]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (selected?.openShiftId)
      apiFetch<{ data: Detail }>(`/cash/shifts/${selected.openShiftId}`)
        .then((x) => setDetail(x.data))
        .catch(() => setDetail(null));
    else setDetail(null);
  }, [selected]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branch || !selected) return;
    const d = new FormData(e.currentTarget);
    try {
      if (dialog === 'open')
        await apiFetch('/cash/shifts/open', {
          method: 'POST',
          body: JSON.stringify({
            branchId: Number(branch.id),
            cashRegisterId: Number(selected.id),
            openingAmount: Number(d.get('amount')),
          }),
        });
      if (dialog === 'movement')
        await apiFetch('/cash/movements', {
          method: 'POST',
          body: JSON.stringify({
            branchId: Number(branch.id),
            shiftId: Number(selected.openShiftId),
            type: d.get('type'),
            concept: d.get('concept'),
            amount: Number(d.get('amount')),
          }),
        });
      if (dialog === 'close')
        await apiFetch('/cash/shifts/close', {
          method: 'POST',
          body: JSON.stringify({
            branchId: Number(branch.id),
            shiftId: Number(selected.openShiftId),
            countedAmount: Number(d.get('amount')),
          }),
        });
      setDialog(null);
      setNotice('Operación registrada');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'CashPanel'));
    }
  }
  async function createRegister() {
    if (!branch) return;
    const name = prompt('Nombre de la caja');
    if (!name) return;
    const code = prompt('Código', 'CAJA-01');
    if (!code) return;
    try {
      await apiFetch('/cash/registers', {
        method: 'POST',
        body: JSON.stringify({ branchId: Number(branch.id), code, name }),
      });
      await load();
    } catch (e) {
      setNotice(reportError(e, 'CashPanel'));
    }
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">TESORERÍA</span>
          <h1>Caja y turnos</h1>
          <p>Apertura, movimientos, arqueo y cierre.</p>
        </div>
        {can('CAJA.CONFIGURAR') && (
          <button className="secondary" onClick={createRegister}>
            Nueva caja
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <div className="cash-layout">
        <section className="panel cash-registers">
          <h2>Cajas</h2>
          {registers.map((x) => (
            <button
              key={x.id}
              className={selected?.id === x.id ? 'cash-item selected' : 'cash-item'}
              onClick={() => setSelected(x)}
            >
              <span>
                <b>{x.name}</b>
                <small>{x.code}</small>
              </span>
              <span className={x.openShiftId ? 'badge ok' : 'badge'}>
                {x.openShiftId ? 'Abierta' : 'Cerrada'}
              </span>
            </button>
          ))}
        </section>
        <section className="panel cash-detail">
          {!selected ? (
            <div className="empty-state">
              <h2>Selecciona una caja</h2>
            </div>
          ) : !selected.openShiftId ? (
            <div className="empty-state">
              <h2>{selected.name}</h2>
              <p>No existe un turno abierto.</p>
              {can('CAJA.ABRIR') && (
                <button className="primary" onClick={() => setDialog('open')}>
                  Abrir caja
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="panel-head">
                <div>
                  <h2>{selected.name}</h2>
                  <p>
                    Turno abierto{' '}
                    {selected.openedAt ? new Date(selected.openedAt).toLocaleString('es-PE') : ''}
                  </p>
                </div>
                <div className="actions compact">
                  {can('CAJA.MOVIMIENTO') && (
                    <button className="secondary" onClick={() => setDialog('movement')}>
                      Movimiento
                    </button>
                  )}
                  {can('CAJA.CERRAR') && (
                    <button className="primary" onClick={() => setDialog('close')}>
                      Cerrar caja
                    </button>
                  )}
                </div>
              </div>
              <section className="summary-grid">
                <article className="metric">
                  <span>APERTURA</span>
                  <h2>S/ {Number(detail?.summary?.openingAmount ?? 0).toFixed(2)}</h2>
                </article>
                <article className="metric">
                  <span>INGRESOS</span>
                  <h2>S/ {Number(detail?.summary?.income ?? 0).toFixed(2)}</h2>
                </article>
                <article className="metric">
                  <span>EGRESOS</span>
                  <h2>S/ {Number(detail?.summary?.expense ?? 0).toFixed(2)}</h2>
                </article>
                <article className="metric">
                  <span>ESPERADO</span>
                  <h2>S/ {Number(detail?.summary?.expected ?? 0).toFixed(2)}</h2>
                </article>
              </section>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Tipo</th>
                      <th>Concepto</th>
                      <th>Usuario</th>
                      <th>Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail?.movements.map((x) => (
                      <tr key={x.id}>
                        <td>{new Date(x.fecha).toLocaleString('es-PE')}</td>
                        <td>
                          <span className={x.type === 'INGRESO' ? 'badge ok' : 'badge'}>{x.type}</span>
                        </td>
                        <td>{x.concept}</td>
                        <td>{x.user}</td>
                        <td>S/ {Number(x.amount).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
      {dialog && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={submit}>
            <div className="panel-head">
              <h2>
                {dialog === 'open'
                  ? 'Abrir caja'
                  : dialog === 'close'
                    ? 'Cerrar y arquear'
                    : 'Registrar movimiento'}
              </h2>
              <button type="button" className="close" onClick={() => setDialog(null)}>
                ×
              </button>
            </div>
            {dialog === 'movement' && (
              <div className="form-grid">
                <label>
                  Tipo
                  <select name="type">
                    <option value="INGRESO">Ingreso</option>
                    <option value="EGRESO">Egreso</option>
                  </select>
                </label>
                <label className="span2">
                  Concepto
                  <input name="concept" minLength={3} required />
                </label>
              </div>
            )}
            <label className="form-grid">
              {dialog === 'close' ? 'Monto contado' : dialog === 'open' ? 'Fondo inicial' : 'Importe'}
              <input name="amount" type="number" min="0" step="0.01" required />
            </label>
            {dialog === 'close' && (
              <p>
                El sistema calculará la diferencia contra S/{' '}
                {Number(detail?.summary?.expected ?? 0).toFixed(2)}.
              </p>
            )}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setDialog(null)}>
                Cancelar
              </button>
              <button className="primary">Confirmar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
