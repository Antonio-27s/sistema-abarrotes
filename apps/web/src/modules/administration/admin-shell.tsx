'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/auth-context';
import { NavIcon } from './nav-icon';

const nav = [
  ['/dashboard', 'Resumen'],
  ['/dashboard/pos', 'Punto de venta'],
  ['/dashboard/ventas', 'Historial de ventas'],
  ['/dashboard/productos', 'Productos'],
  ['/dashboard/precios', 'Presentaciones y precios'],
  ['/dashboard/inventario', 'Inventario'],
  ['/dashboard/lotes', 'Lotes y vencimientos'],
  ['/dashboard/transferencias', 'Transferencias'],
  ['/dashboard/caja', 'Caja y turnos'],
  ['/dashboard/proveedores', 'Proveedores'],
  ['/dashboard/compras', 'Compras'],
  ['/dashboard/reportes', 'Reportes'],
  ['/dashboard/configuracion', 'Empresa y sucursales'],
  ['/dashboard/usuarios', 'Usuarios'],
  ['/dashboard/roles', 'Roles y permisos'],
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, branch, setBranch, logout, loading } = useAuth();
  const path = usePathname();

  if (loading) {
    return (
      <main className="loading">
        <span className="loading-spinner" aria-hidden="true" />
        Cargando configuración…
      </main>
    );
  }

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <Link href="/dashboard" className="logo">
          <span className="logo-mark">AB</span>
          <span className="logo-text">
            <b>Abarrotes</b>
            <small>Gestión comercial</small>
          </span>
        </Link>
        <span className="nav-label">Menú principal</span>
        <nav>
          {nav.map(([href, label]) => (
            <Link key={href} className={path === href ? 'active' : ''} href={href}>
              <NavIcon href={href} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <small>Sesión activa</small>
          <strong>{user?.name}</strong>
          <button onClick={logout}>Cerrar sesión</button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="topbar">
          <div className="branch-switch">
            <small>Sucursal activa</small>
            <select
              value={String(branch?.id ?? '')}
              onChange={(e) => {
                const found = user?.branches.find((x) => String(x.id) === e.target.value);
                if (found) setBranch(found);
              }}
            >
              {user?.branches.map((x) => (
                <option key={x.id} value={String(x.id)}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
          <span className="user-chip">{user?.username}</span>
        </header>
        {children}
      </div>
    </div>
  );
}
