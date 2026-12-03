'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiBlob, apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type T = {
  uuid: string;
  number: string;
  status: string;
  sourceWarehouse: string;
  targetWarehouse: string;
  sourceBranch: string;
  targetBranch: string;
  createdAt: string;
  expectedDeliveryDate?: string;
  overdue: boolean;
  daysInTransit: number;
  items: number;
  sent: number;
  received: number;
  accepted: number;
};
type W = { id: string; branchId: string; nombre: string; branch: string };
type P = { id: string; sku: string; name: string; stock: number; unit: string };
type D = {
  uuid: string;
  number: string;
  status: string;
  sourceWarehouse: string;
  targetWarehouse: string;
  sourceBranch: string;
  targetBranch: string;
  sourceBranchId: string;
  targetBranchId: string;
  sourceWarehouseId: string;
  targetWarehouseId: string;
  expectedDeliveryDate?: string;
  overdue: boolean;
  observation?: string;
  creator: string;
  sender?: string;
  receiver?: string;
  items: {
    id: string;
    productId: string;
    product: string;
    sku: string;
    requested: number;
    sent: number;
    received: number;
    accepted: number;
    lots: { lotNumber: string; expirationDate?: string; sent: number; received: number }[];
  }[];
  receptions: {
    id: string;
    date: string;
    user: string;
    observation?: string;
    items: { product: string; quantity: number; condition: string; reason?: string }[];
  }[];
};
type Transit = {
  uuid: string;
  number: string;
  sentAt: string;
  expectedDeliveryDate?: string;
  daysInTransit: number;
  overdue: boolean;
  sourceBranch: string;
  sourceWarehouse: string;
  targetBranch: string;
  targetWarehouse: string;
  sku: string;
  product: string;
  pendingQuantity: number;
  unitCost: number;
  value: number;
  lots: string;
};
const states = ['', 'BORRADOR', 'ENVIADA', 'RECIBIDA_PARCIAL', 'RECIBIDA', 'CANCELADA'];
export function TransfersPanel() {
  const { branch, can } = useAuth();
  const canCreate = can('TRANSFERENCIAS.CREAR');
  const canReceive = can('TRANSFERENCIAS.RECIBIR');
  const canCancel = can('TRANSFERENCIAS.CANCELAR');
  const [data, setData] = useState<T[]>([]),
    [transit, setTransit] = useState<Transit[]>([]),
    [showTransit, setShowTransit] = useState(false),
    [status, setStatus] = useState(''),
    [warehouses, setWarehouses] = useState<W[]>([]),
    [products, setProducts] = useState<P[]>([]),
    [source, setSource] = useState(''),
    [target, setTarget] = useState(''),
    [expectedDate, setExpectedDate] = useState(''),
    [observation, setObservation] = useState(''),
    [lines, setLines] = useState<{ productId: string; quantity: string }[]>([
      { productId: '', quantity: '1' },
    ]),
    [detail, setDetail] = useState<D | null>(null),
    [create, setCreate] = useState(false),
    [editing, setEditing] = useState<string | null>(null),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!branch) return;
    setBusy(true);
    try {
      const [r, c] = await Promise.all([
        apiFetch<{ data: T[] }>(`/transfers?branchId=${branch.id}&status=${status}`),
        apiFetch<{ data: { warehouses: W[]; products: P[] } }>(
          `/transfers/catalogs?branchId=${branch.id}&sourceWarehouseId=${source}`,
        ),
      ]);
      setData(r.data);
      setWarehouses(c.data.warehouses);
      setProducts(c.data.products);
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel'));
    } finally {
      setBusy(false);
    }
  }, [branch, status, source]);
  useEffect(() => {
    void load();
  }, [load]);
  async function openTransit() {
    if (!branch) return;
    try {
      const r = await apiFetch<{ data: Transit[] }>(`/transfers/in-transit?branchId=${branch.id}`);
      setTransit(r.data);
      setShowTransit(true);
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel'));
    }
  }
  function exportTransit() {
    const rows = [
      [
        'Documento',
        'Origen',
        'Destino',
        'SKU',
        'Producto',
        'Cantidad pendiente',
        'Costo unitario',
        'Valor',
        'Días',
        'Lotes',
      ],
      ...transit.map((x) => [
        `TR-${x.number}`,
        `${x.sourceBranch} / ${x.sourceWarehouse}`,
        `${x.targetBranch} / ${x.targetWarehouse}`,
        x.sku,
        x.product,
        String(x.pendingQuantity),
        String(x.unitCost),
        String(x.value),
        String(x.daysInTransit),
        x.lots,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n'),
      url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })),
      a = document.createElement('a');
    a.href = url;
    a.download = 'mercaderia-en-transito.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  async function open(uuid: string) {
    try {
      const r = await apiFetch<{ data: D }>(`/transfers/${uuid}`);
      setDetail(r.data);
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel.open'));
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!branch) return;
    const payload = {
      branchId: Number(branch.id),
      sourceWarehouseId: Number(source),
      targetWarehouseId: Number(target),
      expectedDeliveryDate: expectedDate || undefined,
      observation: observation.trim() || undefined,
      items: lines.map((x) => ({ productId: Number(x.productId), quantity: Number(x.quantity) })),
    };
    try {
      if (editing) {
        await apiFetch(`/transfers/${editing}`, { method: 'PUT', body: JSON.stringify(payload) });
        setNotice('Borrador actualizado');
        setCreate(false);
        setEditing(null);
        await load();
        await open(editing);
      } else {
        const r = await apiFetch<{ data: { uuid: string }[] }>('/transfers', {
          method: 'POST',
          headers: { 'idempotency-key': crypto.randomUUID() },
          body: JSON.stringify(payload),
        });
        setCreate(false);
        setLines([{ productId: '', quantity: '1' }]);
        setObservation('');
        setNotice('Borrador creado');
        await load();
        if (r.data[0]?.uuid) await open(r.data[0].uuid);
      }
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel.submit'));
    }
  }
  async function action(id: string, a: 'send' | 'cancel') {
    try {
      const body =
        a === 'cancel'
          ? { branchId: Number(branch?.id), reason: prompt('Motivo de cancelación') || '' }
          : undefined;
      if (a === 'cancel' && !body?.reason) return;
      await apiFetch(`/transfers/${id}/${a}`, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      setDetail(null);
      setNotice(a === 'send' ? 'Transferencia despachada con asignación FEFO' : 'Transferencia cancelada');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel'));
    }
  }
  function editDraft() {
    if (!detail) return;
    setSource(String(detail.sourceWarehouseId));
    setTarget(String(detail.targetWarehouseId));
    setExpectedDate(detail.expectedDeliveryDate?.slice(0, 10) ?? '');
    setObservation(detail.observation ?? '');
    setLines(detail.items.map((x) => ({ productId: String(x.productId), quantity: String(x.requested) })));
    setEditing(detail.uuid);
    setDetail(null);
    setCreate(true);
  }
  async function downloadPdf() {
    if (!detail) return;
    try {
      const blob = await apiBlob(`/transfers/${detail.uuid}/document.pdf`),
        url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = `TR-${detail.number}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel'));
    }
  }
  async function receive(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!detail || !branch) return;
    const f = new FormData(e.currentTarget),
      items = detail.items
        .map((x) => ({
          detailId: Number(x.id),
          quantity: Number(f.get(`q-${x.id}`) || 0),
          condition: String(f.get(`condition-${x.id}`) || 'CONFORME'),
          reason: String(f.get(`reason-${x.id}`) || ''),
        }))
        .filter((x) => x.quantity > 0);
    if (!items.length) {
      setNotice('Ingrese al menos una cantidad recibida');
      return;
    }
    try {
      await apiFetch(`/transfers/${detail.uuid}/receive`, {
        method: 'POST',
        body: JSON.stringify({
          branchId: Number(branch.id),
          observation: String(f.get('observation') || ''),
          items,
        }),
      });
      setNotice('Recepción registrada en el kardex destino');
      await open(detail.uuid);
      await load();
    } catch (e) {
      setNotice(reportError(e, 'TransfersPanel'));
    }
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">TRÁNSITO TRAZABLE</span>
          <h1>Transferencias</h1>
          <p>Documentos entre almacenes, despacho FEFO y recepción parcial.</p>
        </div>
        <div className="page-actions">
          <button className="secondary" onClick={openTransit}>
            Mercadería en tránsito
          </button>
          {canCreate && (
            <button
              className="primary"
              onClick={() => {
                setEditing(null);
                setSource('');
                setTarget('');
                setExpectedDate('');
                setObservation('');
                setLines([{ productId: '', quantity: '1' }]);
                setCreate(true);
              }}
            >
              Nueva transferencia
            </button>
          )}
        </div>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="summary-grid">
        <article className="metric">
          <span>EN TRÁNSITO</span>
          <h2>{data.filter((x) => ['ENVIADA', 'RECIBIDA_PARCIAL'].includes(x.status)).length}</h2>
        </article>
        <article className="metric">
          <span>UNIDADES PENDIENTES</span>
          <h2>{data.reduce((a, x) => a + Math.max(0, Number(x.sent) - Number(x.received)), 0).toFixed(3)}</h2>
        </article>
        <article className="metric">
          <span>RECEPCIONES PARCIALES</span>
          <h2>{data.filter((x) => x.status === 'RECIBIDA_PARCIAL').length}</h2>
        </article>
        <article className="metric">
          <span>ENTREGAS ATRASADAS</span>
          <h2 className={data.some((x) => x.overdue) ? 'low-stock' : ''}>
            {data.filter((x) => x.overdue).length}
          </h2>
        </article>
      </section>
      <section className="panel">
        <div className="history-filters">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {states.map((x) => (
              <option key={x} value={x}>
                {x || 'Todos los estados'}
              </option>
            ))}
          </select>
          <button className="secondary" onClick={load}>
            Actualizar
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Documento</th>
                <th>Ruta</th>
                <th>Estado</th>
                <th>Avance</th>
                <th>Creación</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.uuid}>
                  <td>
                    <b>TR-{t.number}</b>
                  </td>
                  <td>
                    {t.sourceBranch} / {t.sourceWarehouse}
                    <br />
                    <small>
                      → {t.targetBranch} / {t.targetWarehouse}
                    </small>
                  </td>
                  <td>
                    <span className="badge">{t.status}</span>
                  </td>
                  <td>
                    {Number(t.received)} procesadas / {Number(t.sent)}
                    <br />
                    <small>
                      {Number(t.accepted)} aceptadas · {Number(t.items)} productos
                    </small>
                  </td>
                  <td>
                    {new Date(t.createdAt).toLocaleString('es-PE')}
                    <small className="block">
                      Entrega:{' '}
                      {t.expectedDeliveryDate
                        ? new Date(`${t.expectedDeliveryDate}T12:00:00`).toLocaleDateString('es-PE')
                        : 'Sin fecha'}
                      {t.overdue
                        ? ' · ATRASADA'
                        : t.daysInTransit
                          ? ` · ${t.daysInTransit} días en tránsito`
                          : ''}
                    </small>
                  </td>
                  <td>
                    <button className="link" onClick={() => open(t.uuid)}>
                      Ver documento
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!busy && !data.length && <div className="empty-state">No hay transferencias.</div>}
      </section>
      {showTransit && (
        <div className="modal-backdrop">
          <div className="modal transfer-modal">
            <div className="panel-head">
              <div>
                <span className="eyebrow">CONTROL LOGÍSTICO</span>
                <h2>Mercadería en tránsito</h2>
                <p>
                  {transit.length} líneas pendientes · Valor S/{' '}
                  {transit.reduce((a, x) => a + Number(x.value), 0).toFixed(2)}
                </p>
              </div>
              <button className="close" onClick={() => setShowTransit(false)}>
                ×
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Documento</th>
                    <th>Ruta</th>
                    <th>Producto / lote</th>
                    <th>Pendiente</th>
                    <th>Valor</th>
                    <th>Antigüedad</th>
                  </tr>
                </thead>
                <tbody>
                  {transit.map((x, i) => (
                    <tr key={`${x.uuid}-${x.sku}-${i}`}>
                      <td>
                        <b>TR-{x.number}</b>
                      </td>
                      <td>
                        {x.sourceWarehouse}
                        <small className="block">→ {x.targetWarehouse}</small>
                      </td>
                      <td>
                        <b>{x.product}</b>
                        <small className="block">
                          {x.sku}
                          {x.lots ? ` · Lotes ${x.lots}` : ''}
                        </small>
                      </td>
                      <td>{Number(x.pendingQuantity).toFixed(3)}</td>
                      <td>S/ {Number(x.value).toFixed(2)}</td>
                      <td>
                        <span className={x.overdue ? 'badge expired' : 'badge'}>
                          {x.daysInTransit} días{x.overdue ? ' · atrasada' : ''}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!transit.length && <div className="empty-state">No hay mercadería pendiente en tránsito.</div>}
            <div className="modal-actions">
              <button className="secondary" onClick={() => setShowTransit(false)}>
                Cerrar
              </button>
              <button className="primary" onClick={exportTransit} disabled={!transit.length}>
                Exportar CSV
              </button>
            </div>
          </div>
        </div>
      )}
      {create && (
        <div className="modal-backdrop">
          <form className="modal transfer-modal" onSubmit={submit}>
            <div className="panel-head">
              <div>
                <h2>{editing ? 'Editar borrador' : 'Nueva transferencia'}</h2>
                <p>
                  {editing
                    ? 'Actualice almacenes, productos o cantidades.'
                    : 'Se guardará inicialmente como borrador.'}
                </p>
              </div>
              <button
                type="button"
                className="close"
                onClick={() => {
                  setCreate(false);
                  setEditing(null);
                }}
              >
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Almacén origen
                <select
                  required
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setLines([{ productId: '', quantity: '1' }]);
                  }}
                >
                  <option value="">Seleccione</option>
                  {warehouses
                    .filter((x) => String(x.branchId) === String(branch?.id))
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Almacén destino
                <select required value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option value="">Seleccione</option>
                  {warehouses
                    .filter((x) => String(x.id) !== source)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.branch} · {x.nombre}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Entrega estimada
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                />
              </label>
              <label className="span2">
                Observación
                <textarea
                  rows={2}
                  maxLength={300}
                  value={observation}
                  onChange={(e) => setObservation(e.target.value)}
                  placeholder="Indicaciones para el despacho o la recepción"
                />
              </label>
            </div>
            <h3>Productos</h3>
            {lines.map((l, i) => (
              <div className="transfer-line" key={i}>
                <select
                  required
                  value={l.productId}
                  onChange={(e) =>
                    setLines((x) => x.map((v, j) => (j === i ? { ...v, productId: e.target.value } : v)))
                  }
                >
                  <option value="">Producto con stock</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name} (disp. {Number(p.stock)})
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={l.quantity}
                  onChange={(e) =>
                    setLines((x) => x.map((v, j) => (j === i ? { ...v, quantity: e.target.value } : v)))
                  }
                />
                <button
                  type="button"
                  className="link"
                  onClick={() => setLines((x) => x.filter((_, j) => j !== i))}
                >
                  Quitar
                </button>
              </div>
            ))}
            <button
              type="button"
              className="secondary"
              onClick={() => setLines((x) => [...x, { productId: '', quantity: '1' }])}
            >
              + Agregar producto
            </button>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setCreate(false);
                  setEditing(null);
                }}
              >
                Cancelar
              </button>
              <button className="primary">{editing ? 'Actualizar borrador' : 'Guardar borrador'}</button>
            </div>
          </form>
        </div>
      )}
      {detail && (
        <div className="modal-backdrop">
          <div className="modal transfer-modal">
            <div className="panel-head">
              <div>
                <span className="eyebrow">TR-{detail.number}</span>
                <h2>
                  {detail.sourceWarehouse} → {detail.targetWarehouse}
                </h2>
                <p>
                  {detail.sourceBranch} → {detail.targetBranch} · Entrega{' '}
                  {detail.expectedDeliveryDate
                    ? new Date(`${detail.expectedDeliveryDate}T12:00:00`).toLocaleDateString('es-PE')
                    : 'sin fecha'}
                  {detail.overdue ? ' · ATRASADA' : ''}
                </p>
              </div>
              <button className="close" onClick={() => setDetail(null)}>
                ×
              </button>
            </div>
            <span className="badge">{detail.status}</span>
            <form onSubmit={receive}>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Solicitada</th>
                      <th>Enviada</th>
                      <th>Procesada</th>
                      <th>Aceptada</th>
                      <th>
                        {['ENVIADA', 'RECIBIDA_PARCIAL'].includes(detail.status) &&
                        String(detail.targetBranchId) === String(branch?.id)
                          ? 'Recibir ahora'
                          : 'Lotes FEFO'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <b>{x.product}</b>
                          <small className="block">
                            {x.sku}
                            {x.lots.length ? ` · ${x.lots.map((l) => l.lotNumber).join(', ')}` : ''}
                          </small>
                        </td>
                        <td>{Number(x.requested)}</td>
                        <td>{Number(x.sent)}</td>
                        <td>{Number(x.received)}</td>
                        <td>{Number(x.accepted)}</td>
                        <td>
                          {canReceive &&
                          ['ENVIADA', 'RECIBIDA_PARCIAL'].includes(detail.status) &&
                          String(detail.targetBranchId) === String(branch?.id) ? (
                            <div className="receipt-input">
                              <input
                                name={`q-${x.id}`}
                                type="number"
                                min="0"
                                max={Number(x.sent) - Number(x.received)}
                                step="0.001"
                                defaultValue={Number(x.sent) - Number(x.received)}
                              />
                              <select name={`condition-${x.id}`} defaultValue="CONFORME">
                                <option value="CONFORME">Conforme</option>
                                <option value="FALTANTE">Faltante — no ingresa a stock</option>
                                <option value="DANADO">Dañado — no ingresa a stock</option>
                              </select>
                              <input name={`reason-${x.id}`} placeholder="Motivo si hay incidencia" />
                            </div>
                          ) : (
                            x.lots.map((l) => (
                              <small className="block" key={l.lotNumber}>
                                {l.lotNumber}: {Number(l.received)}/{Number(l.sent)}
                              </small>
                            ))
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {canReceive &&
                ['ENVIADA', 'RECIBIDA_PARCIAL'].includes(detail.status) &&
                String(detail.targetBranchId) === String(branch?.id) && (
                  <>
                    <label>
                      Observación / discrepancia
                      <input name="observation" placeholder="Faltantes, daños o conformidad" />
                    </label>
                    <div className="modal-actions">
                      <button className="primary">Registrar recepción</button>
                    </div>
                  </>
                )}
            </form>
            <section className="transfer-audit">
              <h3>Responsables y recepciones</h3>
              <p>
                Creó: <b>{detail.creator}</b>
                {detail.sender && (
                  <>
                    {' '}
                    · Despachó: <b>{detail.sender}</b>
                  </>
                )}
                {detail.receiver && (
                  <>
                    {' '}
                    · Última recepción: <b>{detail.receiver}</b>
                  </>
                )}
              </p>
              {detail.receptions.map((r) => (
                <article key={r.id}>
                  <b>
                    {new Date(r.date).toLocaleString('es-PE')} · {r.user}
                  </b>
                  {r.observation && <p>{r.observation}</p>}
                  <small>
                    {r.items
                      .map(
                        (i) =>
                          `${i.product}: ${Number(i.quantity)} (${i.condition}${i.reason ? `, ${i.reason}` : ''})`,
                      )
                      .join(' · ')}
                  </small>
                </article>
              ))}
            </section>
            <div className="modal-actions">
              <button className="secondary" onClick={downloadPdf}>
                Descargar PDF
              </button>
              {canCreate &&
                detail.status === 'BORRADOR' &&
                String(detail.sourceBranchId) === String(branch?.id) && (
                  <button className="secondary" onClick={editDraft}>
                    Editar borrador
                  </button>
                )}
              {canCreate &&
                detail.status === 'BORRADOR' &&
                String(detail.sourceBranchId) === String(branch?.id) && (
                  <button className="primary" onClick={() => action(detail.uuid, 'send')}>
                    Despachar con FEFO
                  </button>
                )}
              {canCancel &&
                ['BORRADOR', 'ENVIADA'].includes(detail.status) &&
                String(detail.sourceBranchId) === String(branch?.id) && (
                  <button className="danger-button" onClick={() => action(detail.uuid, 'cancel')}>
                    Cancelar documento
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
