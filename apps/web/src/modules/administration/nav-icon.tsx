import type { ReactElement } from 'react';

const paths: Record<string, ReactElement> = {
  '/dashboard': (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  '/dashboard/pos': (
    <>
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.3h8.7a1.5 1.5 0 0 0 1.5-1.2L21 7H6" />
    </>
  ),
  '/dashboard/ventas': (
    <>
      <path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z" />
      <path d="M9 7h6M9 11h6M9 15h4" />
    </>
  ),
  '/dashboard/productos': (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  '/dashboard/precios': (
    <>
      <path d="M20 13 13 20a2 2 0 0 1-2.8 0l-7-7V4h9l8 8a1.4 1.4 0 0 1 0 1Z" />
      <circle cx="8.5" cy="8.5" r="1.3" />
    </>
  ),
  '/dashboard/inventario': (
    <>
      <path d="M3 10 12 4l9 6v10H3V10Z" />
      <path d="M7 20v-7h10v7M7 16h10" />
    </>
  ),
  '/dashboard/lotes': (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 10h18M12 14v3l2 1" />
    </>
  ),
  '/dashboard/transferencias': (
    <>
      <path d="M4 7h14l-3-3M20 17H6l3 3" />
      <path d="M18 7v10M6 7v10" />
    </>
  ),
  '/dashboard/caja': (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h4" />
      <circle cx="17" cy="15" r="1" />
    </>
  ),
  '/dashboard/proveedores': (
    <>
      <path d="M2 6h12v11H2zM14 10h4l3 3v4h-7z" />
      <circle cx="6" cy="19" r="1.6" />
      <circle cx="18" cy="19" r="1.6" />
    </>
  ),
  '/dashboard/compras': (
    <>
      <path d="M5 8h14l-1 13H6L5 8Z" />
      <path d="M9 10V6a3 3 0 0 1 6 0v4" />
    </>
  ),
  '/dashboard/reportes': (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  '/dashboard/configuracion': (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  '/dashboard/usuarios': (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.5a3 3 0 0 1 0 5.8M17.5 14.5a6.5 6.5 0 0 1 4 5.5" />
    </>
  ),
  '/dashboard/roles': (
    <>
      <path d="M12 2 20 5v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3Z" />
      <path d="m8.5 12 2.3 2.3 4.8-5" />
    </>
  ),
};

export function NavIcon({ href }: { href: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[href] ?? paths['/dashboard']}
    </svg>
  );
}
