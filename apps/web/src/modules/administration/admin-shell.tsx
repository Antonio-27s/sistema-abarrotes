'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/auth-context';
import { mainNavigation, requiredPermission, roleLabel } from '../auth/access-control';
import { NavIcon } from './nav-icon';

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, branch, roles, can, setBranch, logout, loading } = useAuth();
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const visibleNavigation = mainNavigation.filter((item) => !item.permission || can(item.permission));
  const required = requiredPermission(path);
  const allowed = !required || can(required);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    const desktop = window.matchMedia('(min-width: 901px)');
    const onDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false);
    };

    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onDesktop);

    return () => {
      document.body.style.overflow = previousOverflow;
      if (window.matchMedia('(max-width: 900px)').matches) menuButtonRef.current?.focus();
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onDesktop);
    };
  }, [menuOpen]);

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
      <aside id="main-sidebar" className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <button
          ref={closeButtonRef}
          type="button"
          className="sidebar-close"
          aria-label="Cerrar menú de navegación"
          onClick={() => setMenuOpen(false)}
        >
          ×
        </button>
        <Link href="/dashboard" className="logo">
          <span className="logo-mark">AB</span>
          <span className="logo-text">
            <b>Abarrotes</b>
            <small>Gestión comercial</small>
          </span>
        </Link>
        <span className="nav-label">Menú principal</span>
        <nav>
          {visibleNavigation.map(({ href, label }) => (
            <Link key={href} className={path === href ? 'active' : ''} href={href}>
              <NavIcon href={href} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <small>Sesión activa</small>
          <strong>{user?.name}</strong>
          {roles.length > 0 && <small>{roles.map((code) => roleLabel(code)).join(' · ')}</small>}
          <button onClick={logout}>Cerrar sesión</button>
        </div>
      </aside>
      <button
        type="button"
        className={menuOpen ? 'nav-backdrop visible' : 'nav-backdrop'}
        aria-label="Cerrar menú de navegación"
        tabIndex={menuOpen ? 0 : -1}
        onClick={() => setMenuOpen(false)}
      />
      <div className="admin-main">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              ref={menuButtonRef}
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
              aria-controls="main-sidebar"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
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
          </div>
          <span className="user-chip" title={user?.username}>
            {user?.username}
          </span>
        </header>
        {allowed ? (
          children
        ) : (
          <main className="page">
            <section className="panel empty-state">
              <span className="eyebrow">ACCESO RESTRINGIDO</span>
              <h1>No tienes permiso para este módulo</h1>
              <p>Tu rol en la sucursal activa no incluye la operación solicitada.</p>
              <Link className="primary" href="/dashboard">
                Volver al resumen
              </Link>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
