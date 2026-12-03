export type NavigationItem = {
  href: string;
  label: string;
  permission?: string;
};

export const mainNavigation: NavigationItem[] = [
  { href: '/dashboard', label: 'Resumen' },
  { href: '/dashboard/pos', label: 'Punto de venta', permission: 'VENTAS.CREAR' },
  { href: '/dashboard/ventas', label: 'Historial de ventas', permission: 'VENTAS.VER' },
  { href: '/dashboard/productos', label: 'Productos', permission: 'PRODUCTOS.VER' },
  { href: '/dashboard/precios', label: 'Presentaciones y precios', permission: 'PRECIOS.VER' },
  { href: '/dashboard/inventario', label: 'Inventario', permission: 'INVENTARIO.VER' },
  { href: '/dashboard/lotes', label: 'Lotes y vencimientos', permission: 'LOTES.VER' },
  { href: '/dashboard/transferencias', label: 'Transferencias', permission: 'TRANSFERENCIAS.VER' },
  { href: '/dashboard/caja', label: 'Caja y turnos', permission: 'CAJA.VER' },
  { href: '/dashboard/proveedores', label: 'Proveedores', permission: 'PROVEEDORES.VER' },
  { href: '/dashboard/compras', label: 'Compras', permission: 'COMPRAS.VER' },
  { href: '/dashboard/reportes', label: 'Reportes', permission: 'REPORTES.VER' },
  { href: '/dashboard/configuracion', label: 'Empresa y sucursales', permission: 'CONFIGURACION.VER' },
  { href: '/dashboard/usuarios', label: 'Usuarios', permission: 'USUARIOS.VER' },
  { href: '/dashboard/roles', label: 'Roles y permisos', permission: 'ROLES.EDITAR' },
];

const routePermissions = mainNavigation.filter((item): item is NavigationItem & { permission: string } =>
  Boolean(item.permission),
);

export function requiredPermission(pathname: string): string | null {
  if (pathname === '/dashboard' || pathname === '/dashboard/') return null;
  const match = routePermissions.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  return match?.permission ?? null;
}

const roleLabels: Record<string, string> = {
  ADMIN: 'Administrador',
  ALMACENERO: 'Almacenero',
  CAJERO: 'Vendedor',
  VENDEDOR: 'Vendedor',
};

export function roleLabel(code: string): string {
  return roleLabels[code] ?? code;
}

export function roleDisplayName(code: string, name: string): string {
  return roleLabels[code] ?? name;
}
