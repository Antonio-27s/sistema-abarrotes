'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
import { roleDisplayName } from '../auth/access-control';
type Role = { id: string; codigo: string; nombre: string; activo?: boolean };
type User = {
  id: string;
  username: string;
  email: string;
  nombre: string;
  activo: boolean;
  ultimoAcceso?: string;
  roles: Role[];
};
export function UsersPanel() {
  const { branch, can } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [open, setOpen] = useState(false);
  const [assigning, setAssigning] = useState<User | null>(null);
  const [assignmentRoleId, setAssignmentRoleId] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!branch) return;
    try {
      const [u, r] = await Promise.all([
        apiFetch<{ data: User[] }>(`/administration/users?branchId=${branch.id}`),
        apiFetch<{ data: Role[] }>('/administration/roles'),
      ]);
      setUsers(u.data);
      setRoles(r.data);
    } catch (e) {
      setNotice(reportError(e, 'UsersPanel'));
    }
  }, [branch]);
  useEffect(() => {
    load();
  }, [load]);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branch) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await apiFetch('/administration/users', {
        method: 'POST',
        body: JSON.stringify({
          username: data.get('username'),
          email: data.get('email'),
          nombre: data.get('nombre'),
          password: data.get('password'),
          rolId: Number(data.get('rolId')),
          sucursalId: Number(branch.id),
        }),
      });
      setOpen(false);
      setNotice('Usuario creado correctamente');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'UsersPanel'));
    } finally {
      setBusy(false);
    }
  }
  function openAssignment(user: User) {
    setAssignmentRoleId('');
    setAssigning(user);
  }
  async function assignRole(assign: boolean) {
    if (!assigning || !branch) return;
    const roleId = Number(assignmentRoleId);
    if (!roleId) {
      setNotice('Selecciona un rol');
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/administration/users/${assigning.id}/roles`, {
        method: 'POST',
        body: JSON.stringify({ rolId: roleId, sucursalId: Number(branch.id), asignar: assign }),
      });
      setNotice(assign ? 'Rol asignado en la sucursal activa' : 'Rol retirado de la sucursal activa');
      setAssigning(null);
      await load();
    } catch (e) {
      setNotice(reportError(e, 'UsersPanel.assignRole'));
    } finally {
      setBusy(false);
    }
  }
  async function toggle(user: User) {
    if (!confirm(`${user.activo ? 'Desactivar' : 'Activar'} a ${user.nombre}?`)) return;
    try {
      await apiFetch(`/administration/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !user.activo }),
      });
      await load();
    } catch (e) {
      setNotice(reportError(e, 'UsersPanel'));
    }
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">SEGURIDAD</span>
          <h1>Usuarios</h1>
          <p>Acceso, estado y roles para {branch?.name ?? 'la sucursal activa'}.</p>
        </div>
        {can('USUARIOS.CREAR') && (
          <button className="primary" onClick={() => setOpen(true)}>
            Nuevo usuario
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Nombre</th>
                <th>Roles</th>
                <th>Último acceso</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <b>{user.username}</b>
                    <small className="block">{user.email}</small>
                  </td>
                  <td>{user.nombre}</td>
                  <td>
                    {user.roles.length
                      ? user.roles.map((r) => (
                          <span className="badge role" key={r.id}>
                            {roleDisplayName(r.codigo, r.nombre)}
                          </span>
                        ))
                      : '—'}
                  </td>
                  <td>{user.ultimoAcceso ? new Date(user.ultimoAcceso).toLocaleString('es-PE') : 'Nunca'}</td>
                  <td>
                    <span className={user.activo ? 'badge ok' : 'badge'}>
                      {user.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    {can('USUARIOS.EDITAR') && (
                      <>
                        <button className="link" onClick={() => openAssignment(user)}>
                          Asignar rol
                        </button>
                        <button className="link" onClick={() => toggle(user)}>
                          {user.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {assigning && (
        <div className="modal-backdrop">
          <form
            className="modal"
            id="role-assignment"
            onSubmit={(e) => {
              e.preventDefault();
              void assignRole(true);
            }}
          >
            <div className="panel-head">
              <div>
                <span className="eyebrow">ACCESO POR SUCURSAL</span>
                <h2>Asignar rol</h2>
                <p>
                  {assigning.nombre} · {branch?.name ?? 'Sucursal activa'}
                </p>
              </div>
              <button type="button" className="close" onClick={() => setAssigning(null)}>
                ×
              </button>
            </div>
            <p className="hint">
              Los permisos se aplican únicamente a la sucursal activa. Cambia de sucursal en la barra superior
              para administrar otro acceso.
            </p>
            <label>
              Rol
              <select
                name="rolId"
                value={assignmentRoleId}
                onChange={(e) => setAssignmentRoleId(e.target.value)}
                required
              >
                <option value="">Seleccionar</option>
                {roles
                  .filter((role) => role.activo !== false)
                  .map((role) => (
                    <option key={role.id} value={role.id}>
                      {roleDisplayName(role.codigo, role.nombre)}
                    </option>
                  ))}
              </select>
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setAssigning(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="danger-button"
                disabled={busy}
                onClick={() => void assignRole(false)}
              >
                Quitar rol
              </button>
              <button className="primary" disabled={busy}>
                Asignar rol
              </button>
            </div>
          </form>
        </div>
      )}
      {open && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={create}>
            <div className="panel-head">
              <h2>Nuevo usuario</h2>
              <button type="button" className="close" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Usuario
                <input name="username" minLength={3} required />
              </label>
              <label>
                Correo
                <input name="email" type="email" required />
              </label>
              <label className="span2">
                Nombre completo
                <input name="nombre" required />
              </label>
              <label>
                Contraseña temporal
                <input name="password" type="password" minLength={12} required />
              </label>
              <label>
                Rol
                <select name="rolId" required>
                  <option value="">Seleccionar</option>
                  {roles
                    .filter((r) => r.codigo)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {roleDisplayName(r.codigo, r.nombre)}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <p className="hint">
              La contraseña debe contener al menos 12 caracteres. El usuario podrá acceder únicamente a la
              sucursal activa.
            </p>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button className="primary" disabled={busy}>
                Crear usuario
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
