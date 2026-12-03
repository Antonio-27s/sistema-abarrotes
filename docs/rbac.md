# Control de acceso basado en roles (RBAC)

## Roles operativos

La interfaz trabaja con los tres roles activos del negocio. La migración `0015_rbac_vendedor.sql` convierte el antiguo código `CAJERO` en `VENDEDOR`, conserva sus permisos y traslada las asignaciones por sucursal.

| Rol visible   | Código interno | Alcance                                                                                   |
| ------------- | -------------- | ----------------------------------------------------------------------------------------- |
| Administrador | `ADMIN`        | Configuración, seguridad y todos los módulos operativos.                                  |
| Almacenero    | `ALMACENERO`   | Productos, precios en consulta, inventario, lotes, compras, proveedores y transferencias. |
| Vendedor      | `VENDEDOR`     | POS, clientes, ventas, devoluciones, consulta de productos/precios/inventario y caja.     |

La autorización real no se decide por el nombre del rol. El backend consulta `seguridad.fn_tiene_permiso(usuario, sucursal, permiso)` en cada operación, por lo que un permiso revocado surte efecto aunque el usuario tenga una sesión abierta.

## Matriz de navegación

| Módulo                   |    Administrador     | Almacenero | Vendedor |
| ------------------------ | :------------------: | :--------: | :------: |
| Resumen                  |          Sí          |     Sí     |    Sí    |
| Punto de venta           |          Sí          |     No     |    Sí    |
| Historial de ventas      |          Sí          |     No     |    Sí    |
| Productos                |       Gestiona       |  Gestiona  | Consulta |
| Presentaciones y precios |       Gestiona       |  Consulta  | Consulta |
| Inventario               |       Gestiona       |  Gestiona  | Consulta |
| Lotes y vencimientos     |       Gestiona       |  Gestiona  |    No    |
| Transferencias           |       Gestiona       |  Gestiona  |    No    |
| Caja y turnos            | Gestiona y configura |     No     |  Opera   |
| Proveedores              |       Gestiona       |  Gestiona  |    No    |
| Compras                  |       Gestiona       |  Gestiona  |    No    |
| Reportes                 |          Sí          |     No     |    No    |
| Empresa y sucursales     |          Sí          |     No     |    No    |
| Usuarios                 |          Sí          |     No     |    No    |
| Roles y permisos         |          Sí          |     No     |    No    |

Las acciones internas siguen el mismo criterio. Por ejemplo, el Vendedor no ve anulación de ventas, ajustes de inventario, mermas, compras ni administración de precios. El Almacenero no ve POS, caja, usuarios ni configuración.

## Aplicación en frontend

- `GET /auth/me` devuelve `access`: una entrada por sucursal con roles activos y permisos.
- `AuthProvider` calcula `roles`, `permissions` y `can(...)` para la sucursal activa.
- `access-control.ts` define el permiso mínimo de cada ruta y del menú.
- `AdminShell` filtra el menú y muestra acceso restringido si se escribe una URL sin permiso.
- Los botones de crear, editar, anular, ajustar, recibir y administrar se ocultan según permiso.
- El cambio de sucursal recalcula los permisos; no concede acceso por sí mismo porque el backend vuelve a validarlo.

## Aplicación en backend

- `PermissionsGuard` valida permisos en la sucursal enviada por `X-Branch-Id`, cuerpo o query.
- Los permisos normales son acumulativos.
- `RequireAnyPermission` se usa cuando una operación admite alternativas reales: lectura de roles para administración de usuarios o de roles, y consulta FEFO desde el POS con `VENTAS.CREAR`.
- Crear productos/proveedores exige `*.CREAR`; editar usa `PUT /:id` y exige `*.EDITAR`. Antes ambos verbos compartían una validación que exigía los dos permisos a la vez.
- Las funciones SQL de permisos ignoran roles inactivos.

## Asignación de roles

En **Usuarios → Asignar rol** se asigna o retira un rol para la sucursal activa. Para administrar otra sucursal se debe cambiar primero el selector de la barra superior. La contraseña y el rol no se comparten entre sucursales.
