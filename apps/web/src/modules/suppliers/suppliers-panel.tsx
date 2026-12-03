'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Supplier = {
  id: string;
  codigo: string;
  numeroDocumento: string;
  razonSocial: string;
  nombreComercial?: string;
  direccion?: string;
  ubigeo?: string;
  telefono?: string;
  email?: string;
  contacto?: string;
  telefonoContacto?: string;
  diasCredito: number;
  activo: boolean;
};
const empty = {
  codigo: '',
  numeroDocumento: '',
  razonSocial: '',
  nombreComercial: '',
  direccion: '',
  ubigeo: '',
  telefono: '',
  email: '',
  contacto: '',
  telefonoContacto: '',
  diasCredito: 0,
  activo: true,
};
export function SuppliersPanel() {
  const { can } = useAuth();
  const [items, setItems] = useState<Supplier[]>([]);
  const [editing, setEditing] = useState<Partial<Supplier> | null>(null);
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    try {
      const result = await apiFetch<{ data: Supplier[] }>(`/suppliers?q=${encodeURIComponent(q)}`);
      setItems(result.data);
    } catch (e) {
      setNotice(reportError(e, 'SuppliersPanel'));
    }
  }, [q]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiFetch(editing.id ? `/suppliers/${editing.id}` : '/suppliers', {
        method: editing.id ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...editing,
          id: editing.id ? Number(editing.id) : undefined,
          tipoDocumentoCodigo: '6',
          diasCredito: Number(editing.diasCredito),
        }),
      });
      setEditing(null);
      setNotice('Proveedor guardado');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'SuppliersPanel'));
    }
  }
  const set = (key: keyof Supplier, value: unknown) => setEditing((x) => ({ ...x, [key]: value }));
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">ABASTECIMIENTO</span>
          <h1>Proveedores</h1>
          <p>Datos fiscales, contacto y condiciones de crédito.</p>
        </div>
        {can('PROVEEDORES.CREAR') && (
          <button className="primary" onClick={() => setEditing(empty)}>
            Nuevo proveedor
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="panel">
        <input
          className="search"
          placeholder="Buscar por razón social, RUC o código"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Proveedor</th>
                <th>RUC</th>
                <th>Contacto</th>
                <th>Crédito</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.codigo}</b>
                  </td>
                  <td>
                    {x.razonSocial}
                    <small className="block">{x.email}</small>
                  </td>
                  <td>{x.numeroDocumento}</td>
                  <td>
                    {x.contacto || '—'}
                    <small className="block">{x.telefonoContacto}</small>
                  </td>
                  <td>{x.diasCredito} días</td>
                  <td>
                    <span className={x.activo ? 'badge ok' : 'badge'}>
                      {x.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    {can('PROVEEDORES.EDITAR') && (
                      <button className="link" onClick={() => setEditing(x)}>
                        Editar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {editing && (
        <div className="modal-backdrop">
          <form className="modal wide" onSubmit={save}>
            <div className="panel-head">
              <h2>{editing.id ? 'Editar' : 'Nuevo'} proveedor</h2>
              <button type="button" className="close" onClick={() => setEditing(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Código
                <input
                  value={editing.codigo ?? ''}
                  onChange={(e) => set('codigo', e.target.value.toUpperCase())}
                  required
                />
              </label>
              <label>
                RUC
                <input
                  value={editing.numeroDocumento ?? ''}
                  onChange={(e) => set('numeroDocumento', e.target.value.replace(/\D/g, '').slice(0, 11))}
                  minLength={11}
                  required
                />
              </label>
              <label className="span2">
                Razón social
                <input
                  value={editing.razonSocial ?? ''}
                  onChange={(e) => set('razonSocial', e.target.value)}
                  required
                />
              </label>
              <label>
                Nombre comercial
                <input
                  value={editing.nombreComercial ?? ''}
                  onChange={(e) => set('nombreComercial', e.target.value)}
                />
              </label>
              <label>
                Correo
                <input
                  type="email"
                  value={editing.email ?? ''}
                  onChange={(e) => set('email', e.target.value)}
                />
              </label>
              <label className="span2">
                Dirección
                <input value={editing.direccion ?? ''} onChange={(e) => set('direccion', e.target.value)} />
              </label>
              <label>
                Teléfono
                <input value={editing.telefono ?? ''} onChange={(e) => set('telefono', e.target.value)} />
              </label>
              <label>
                Ubigeo
                <input
                  value={editing.ubigeo ?? ''}
                  onChange={(e) => set('ubigeo', e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </label>
              <label>
                Contacto
                <input value={editing.contacto ?? ''} onChange={(e) => set('contacto', e.target.value)} />
              </label>
              <label>
                Teléfono contacto
                <input
                  value={editing.telefonoContacto ?? ''}
                  onChange={(e) => set('telefonoContacto', e.target.value)}
                />
              </label>
              <label>
                Días de crédito
                <input
                  type="number"
                  min="0"
                  max="365"
                  value={editing.diasCredito ?? 0}
                  onChange={(e) => set('diasCredito', e.target.valueAsNumber)}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.activo ?? true}
                  onChange={(e) => set('activo', e.target.checked)}
                />
                Proveedor activo
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button className="primary">Guardar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
