'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Company = {
  id: string;
  codigo: string;
  ruc: string;
  razonSocial: string;
  nombreComercial?: string;
  direccionFiscal?: string;
  ubigeo?: string;
  telefono?: string;
  email?: string;
  porcentajeIgv: number;
  preciosIncluyenIgv: boolean;
  activo: boolean;
};
type Branch = {
  id: string;
  empresaId: string;
  codigo: string;
  nombre: string;
  direccion?: string;
  ubigeo?: string;
  esPrincipal: boolean;
  activo: boolean;
};
const emptyCompany = {
  codigo: '',
  ruc: '',
  razonSocial: '',
  nombreComercial: '',
  direccionFiscal: '',
  ubigeo: '',
  telefono: '',
  email: '',
  porcentajeIgv: 18,
  preciosIncluyenIgv: true,
};
export function ConfigurationPanel() {
  const { branch: activeBranch, can } = useAuth();
  const canEdit = can('CONFIGURACION.EDITAR');
  const [company, setCompany] = useState<Company | typeof emptyCompany>(emptyCompany);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branch, setBranch] = useState<Partial<Branch> | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!activeBranch) return;
    try {
      const companies = await apiFetch<{ data: Company[] }>('/configuration/companies');
      const current = companies.data[0];
      if (current) {
        setCompany(current);
        const result = await apiFetch<{ data: Branch[] }>(`/configuration/companies/${current.id}/branches`);
        setBranches(result.data);
      }
    } catch (e) {
      setNotice(reportError(e, 'ConfigurationPanel', 'No se pudo cargar'));
    }
  }, [activeBranch]);
  useEffect(() => {
    load();
  }, [load]);
  async function saveCompany(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      await apiFetch('/configuration/companies', {
        method: 'POST',
        body: JSON.stringify({ ...company, porcentajeIgv: Number(company.porcentajeIgv) }),
      });
      setNotice('Datos de empresa guardados');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'ConfigurationPanel'));
    } finally {
      setBusy(false);
    }
  }
  async function saveBranch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!('id' in company)) return;
    setBusy(true);
    try {
      await apiFetch('/configuration/branches', {
        method: 'POST',
        body: JSON.stringify({
          ...branch,
          empresaId: Number(company.id),
          id: branch?.id ? Number(branch.id) : undefined,
          esPrincipal: Boolean(branch?.esPrincipal),
        }),
      });
      setBranch(null);
      setNotice('Sucursal guardada');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'ConfigurationPanel'));
    } finally {
      setBusy(false);
    }
  }
  const field = (key: keyof typeof emptyCompany, value: string | number | boolean) =>
    setCompany((prev) => ({ ...prev, [key]: value }));
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">CONFIGURACIÓN</span>
          <h1>Empresa y sucursales</h1>
          <p>Información tributaria y establecimientos que operan el sistema.</p>
        </div>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <form className="panel" onSubmit={saveCompany}>
        <div className="panel-head">
          <div>
            <h2>Datos de la empresa</h2>
            <p>Los cambios de RUC y razón social quedan auditados.</p>
          </div>
          {canEdit && (
            <button className="primary" disabled={busy}>
              Guardar cambios
            </button>
          )}
        </div>
        <div className="form-grid">
          <label>
            Código
            <input
              value={company.codigo}
              onChange={(e) => field('codigo', e.target.value.toUpperCase())}
              required
            />
          </label>
          <label>
            RUC
            <input
              value={company.ruc}
              onChange={(e) => field('ruc', e.target.value.replace(/\D/g, '').slice(0, 11))}
              minLength={11}
              required
            />
          </label>
          <label className="span2">
            Razón social
            <input
              value={company.razonSocial}
              onChange={(e) => field('razonSocial', e.target.value)}
              required
            />
          </label>
          <label>
            Nombre comercial
            <input
              value={company.nombreComercial ?? ''}
              onChange={(e) => field('nombreComercial', e.target.value)}
            />
          </label>
          <label>
            Correo
            <input
              type="email"
              value={company.email ?? ''}
              onChange={(e) => field('email', e.target.value)}
            />
          </label>
          <label className="span2">
            Dirección fiscal
            <input
              value={company.direccionFiscal ?? ''}
              onChange={(e) => field('direccionFiscal', e.target.value)}
            />
          </label>
          <label>
            Ubigeo
            <input
              value={company.ubigeo ?? ''}
              onChange={(e) => field('ubigeo', e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          <label>
            Teléfono
            <input value={company.telefono ?? ''} onChange={(e) => field('telefono', e.target.value)} />
          </label>
          <label>
            IGV (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={company.porcentajeIgv}
              onChange={(e) => field('porcentajeIgv', Number(e.target.value))}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={company.preciosIncluyenIgv}
              onChange={(e) => field('preciosIncluyenIgv', e.target.checked)}
            />
            Los precios incluyen IGV
          </label>
        </div>
      </form>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Sucursales</h2>
            <p>Una sucursal puede tener almacenes, cajas y usuarios propios.</p>
          </div>
          {canEdit && (
            <button
              className="secondary"
              onClick={() =>
                setBranch({
                  codigo: '',
                  nombre: '',
                  direccion: '',
                  ubigeo: '',
                  esPrincipal: false,
                  activo: true,
                })
              }
            >
              Nueva sucursal
            </button>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Nombre</th>
                <th>Dirección</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {branches.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.codigo}</b>
                  </td>
                  <td>{x.nombre}</td>
                  <td>{x.direccion || '—'}</td>
                  <td>{x.esPrincipal ? 'Principal' : 'Sucursal'}</td>
                  <td>
                    <span className={x.activo ? 'badge ok' : 'badge'}>
                      {x.activo ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td>
                    {canEdit && (
                      <button className="link" onClick={() => setBranch(x)}>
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
      {branch && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={saveBranch}>
            <div className="panel-head">
              <h2>{branch.id ? 'Editar' : 'Nueva'} sucursal</h2>
              <button type="button" className="close" onClick={() => setBranch(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Código
                <input
                  value={branch.codigo ?? ''}
                  onChange={(e) => setBranch({ ...branch, codigo: e.target.value.toUpperCase() })}
                  required
                />
              </label>
              <label>
                Nombre
                <input
                  value={branch.nombre ?? ''}
                  onChange={(e) => setBranch({ ...branch, nombre: e.target.value })}
                  required
                />
              </label>
              <label className="span2">
                Dirección
                <input
                  value={branch.direccion ?? ''}
                  onChange={(e) => setBranch({ ...branch, direccion: e.target.value })}
                />
              </label>
              <label>
                Ubigeo
                <input
                  value={branch.ubigeo ?? ''}
                  onChange={(e) =>
                    setBranch({ ...branch, ubigeo: e.target.value.replace(/\D/g, '').slice(0, 6) })
                  }
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(branch.esPrincipal)}
                  onChange={(e) => setBranch({ ...branch, esPrincipal: e.target.checked })}
                />
                Sucursal principal
              </label>
              {branch.id && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={branch.activo !== false}
                    onChange={(e) => setBranch({ ...branch, activo: e.target.checked })}
                  />
                  Sucursal activa
                </label>
              )}
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setBranch(null)}>
                Cancelar
              </button>
              <button className="primary" disabled={busy}>
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
