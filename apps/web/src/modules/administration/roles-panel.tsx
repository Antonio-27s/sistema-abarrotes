'use client';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
import { roleDisplayName } from '../auth/access-control';
type Permission = { id: string; codigo: string; modulo: string; accion: string; descripcion: string };
type Role = { id: string; codigo: string; nombre: string; activo: boolean; permisos: Permission[] };
export function RolesPanel() {
  const { can } = useAuth();
  const canEdit = can('ROLES.EDITAR');
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [editing, setEditing] = useState<Partial<Role> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([
        apiFetch<{ data: Role[] }>('/administration/roles'),
        apiFetch<{ data: Permission[] }>('/administration/permissions'),
      ]);
      setRoles(r.data);
      setPermissions(p.data);
    } catch (e) {
      setNotice(reportError(e, 'RolesPanel'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const grouped = useMemo(() => Object.groupBy(permissions, (p) => p.modulo), [permissions]);
  function edit(role?: Role) {
    setEditing(role ?? { codigo: '', nombre: '', activo: true });
    setSelected(new Set(role?.permisos.map((p) => String(p.id)) ?? []));
  }
  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await apiFetch('/administration/roles', {
        method: 'POST',
        body: JSON.stringify({
          id: editing.id ? Number(editing.id) : undefined,
          codigo: editing.codigo,
          nombre: editing.nombre,
          activo: editing.activo ?? true,
          permisos: [...selected].map(Number),
        }),
      });
      setEditing(null);
      setNotice('Rol guardado correctamente');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'RolesPanel'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">AUTORIZACIÓN</span>
          <h1>Roles y permisos</h1>
          <p>Define qué operaciones puede realizar cada perfil.</p>
        </div>
        {canEdit && (
          <button className="primary" onClick={() => edit()}>
            Nuevo rol
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="role-grid">
        {roles.map((role) => (
          <article className="panel role-card" key={role.id}>
            <div className="panel-head">
              <div>
                <span className="badge role">{role.codigo}</span>
                <h2>{roleDisplayName(role.codigo, role.nombre)}</h2>
              </div>
              {canEdit && (
                <button className="link" onClick={() => edit(role)}>
                  Editar
                </button>
              )}
            </div>
            <p>{role.permisos.length} permisos asignados</p>
            <div className="permission-preview">
              {role.permisos.slice(0, 5).map((p) => (
                <small key={p.id}>{p.codigo}</small>
              ))}
              {role.permisos.length > 5 && <small>+{role.permisos.length - 5} más</small>}
            </div>
          </article>
        ))}
      </section>
      {editing && (
        <div className="modal-backdrop">
          <form className="modal wide" onSubmit={save}>
            <div className="panel-head">
              <h2>{editing.id ? 'Editar' : 'Nuevo'} rol</h2>
              <button type="button" className="close" onClick={() => setEditing(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Código
                <input
                  value={editing.codigo ?? ''}
                  onChange={(e) => setEditing({ ...editing, codigo: e.target.value.toUpperCase() })}
                  required
                />
              </label>
              <label>
                Nombre
                <input
                  value={editing.nombre ?? ''}
                  onChange={(e) => setEditing({ ...editing, nombre: e.target.value })}
                  required
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.activo ?? true}
                  onChange={(e) => setEditing({ ...editing, activo: e.target.checked })}
                />
                Rol activo
              </label>
            </div>
            <h3>Permisos</h3>
            <div className="permission-groups">
              {Object.entries(grouped).map(([module, items]) => (
                <fieldset key={module}>
                  <legend>{module}</legend>
                  {items?.map((p) => (
                    <label className="permission" key={p.id}>
                      <input
                        type="checkbox"
                        checked={selected.has(String(p.id))}
                        onChange={() => toggle(String(p.id))}
                      />
                      <span>
                        <b>{p.codigo}</b>
                        <small>{p.descripcion}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button className="primary" disabled={busy}>
                Guardar rol
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
