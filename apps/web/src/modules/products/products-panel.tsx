'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Item = {
  id: string;
  sku: string;
  codigoBarras?: string;
  nombre: string;
  descripcion?: string;
  categoriaId?: string;
  categoria?: string;
  marcaId?: string;
  marca?: string;
  unidadMedidaCodigo: string;
  tipoAfectacionIgvCodigo: string;
  controlaStock: boolean;
  controlaLote: boolean;
  controlaVencimiento: boolean;
  stockMinimo: number;
  precioCompraReferencia: number;
  precioVenta: number;
  precioIncluyeIgv: boolean;
  activo: boolean;
};
type Cat = { id: string; nombre: string };
type Code = { codigo: string; nombre: string };
const blank = {
  sku: '',
  codigoBarras: '',
  nombre: '',
  descripcion: '',
  categoriaId: '',
  marcaId: '',
  unidadMedidaCodigo: 'NIU',
  tipoAfectacionIgvCodigo: '10',
  controlaStock: true,
  controlaLote: false,
  controlaVencimiento: false,
  stockMinimo: 0,
  precioCompraReferencia: 0,
  precioVenta: 0,
  precioIncluyeIgv: true,
  activo: true,
};
export function ProductsPanel() {
  const { can } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [catalogs, setCatalogs] = useState<{
    categories: Cat[];
    brands: Cat[];
    units: Code[];
    taxes: Code[];
  }>({ categories: [], brands: [], units: [], taxes: [] });
  const [editing, setEditing] = useState<Partial<Item> | null>(null);
  const [q, setQ] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([
        apiFetch<{ data: Item[] }>(`/products?q=${encodeURIComponent(q)}`),
        apiFetch<{ data: typeof catalogs }>('/products/catalogs'),
      ]);
      setItems(p.data);
      setCatalogs(c.data);
    } catch (e) {
      setNotice(reportError(e, 'ProductsPanel'));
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
      await apiFetch(editing.id ? `/products/${editing.id}` : '/products', {
        method: editing.id ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...editing,
          id: editing.id ? Number(editing.id) : undefined,
          categoriaId: editing.categoriaId ? Number(editing.categoriaId) : null,
          marcaId: editing.marcaId ? Number(editing.marcaId) : null,
          stockMinimo: Number(editing.stockMinimo),
          precioCompraReferencia: Number(editing.precioCompraReferencia),
          precioVenta: Number(editing.precioVenta),
        }),
      });
      setEditing(null);
      setNotice('Producto guardado');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'ProductsPanel'));
    }
  }
  const set = (key: keyof Item, value: unknown) => setEditing((x) => ({ ...x, [key]: value }));
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">CATÁLOGO</span>
          <h1>Productos</h1>
          <p>Precios, impuestos y controles de inventario.</p>
        </div>
        {can('PRODUCTOS.CREAR') && (
          <button className="primary" onClick={() => setEditing(blank)}>
            Nuevo producto
          </button>
        )}
      </div>
      {notice && <div className="notice">{notice}</div>}
      <section className="panel">
        <input
          className="search"
          placeholder="Buscar por nombre, SKU o código de barras"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>IGV</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.sku}</b>
                    <small className="block">{x.codigoBarras}</small>
                  </td>
                  <td>
                    {x.nombre}
                    <small className="block">{x.marca}</small>
                  </td>
                  <td>{x.categoria || '—'}</td>
                  <td>S/ {Number(x.precioVenta).toFixed(2)}</td>
                  <td>{x.tipoAfectacionIgvCodigo === '10' ? 'Gravado' : 'No gravado'}</td>
                  <td>
                    <span className={x.activo ? 'badge ok' : 'badge'}>
                      {x.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    {can('PRODUCTOS.EDITAR') && (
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
              <h2>{editing.id ? 'Editar' : 'Nuevo'} producto</h2>
              <button type="button" className="close" onClick={() => setEditing(null)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                SKU
                <input
                  value={editing.sku ?? ''}
                  onChange={(e) => set('sku', e.target.value.toUpperCase())}
                  required
                />
              </label>
              <label>
                Código de barras
                <input
                  value={editing.codigoBarras ?? ''}
                  onChange={(e) => set('codigoBarras', e.target.value)}
                />
              </label>
              <label className="span2">
                Nombre
                <input
                  value={editing.nombre ?? ''}
                  onChange={(e) => set('nombre', e.target.value)}
                  required
                />
              </label>
              <label className="span2">
                Descripción
                <textarea
                  rows={3}
                  value={editing.descripcion ?? ''}
                  onChange={(e) => set('descripcion', e.target.value)}
                  placeholder="Detalle opcional para identificar el producto"
                />
              </label>
              <label>
                Categoría
                <select
                  value={editing.categoriaId ?? ''}
                  onChange={(e) => set('categoriaId', e.target.value)}
                >
                  <option value="">Sin categoría</option>
                  {catalogs.categories.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Marca
                <select value={editing.marcaId ?? ''} onChange={(e) => set('marcaId', e.target.value)}>
                  <option value="">Sin marca</option>
                  {catalogs.brands.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Unidad
                <select
                  value={editing.unidadMedidaCodigo}
                  onChange={(e) => set('unidadMedidaCodigo', e.target.value)}
                >
                  {catalogs.units.map((x) => (
                    <option key={x.codigo} value={x.codigo}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Afectación IGV
                <select
                  value={editing.tipoAfectacionIgvCodigo}
                  onChange={(e) => set('tipoAfectacionIgvCodigo', e.target.value)}
                >
                  {catalogs.taxes.map((x) => (
                    <option key={x.codigo} value={x.codigo}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Precio compra
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editing.precioCompraReferencia ?? 0}
                  onChange={(e) => set('precioCompraReferencia', e.target.valueAsNumber)}
                />
              </label>
              <label>
                Precio venta
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editing.precioVenta ?? 0}
                  onChange={(e) => set('precioVenta', e.target.valueAsNumber)}
                />
              </label>
              <label>
                Stock mínimo
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={editing.stockMinimo ?? 0}
                  onChange={(e) => set('stockMinimo', e.target.valueAsNumber)}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.precioIncluyeIgv ?? true}
                  onChange={(e) => set('precioIncluyeIgv', e.target.checked)}
                />
                El precio de venta incluye IGV
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.controlaStock ?? true}
                  onChange={(e) => set('controlaStock', e.target.checked)}
                />
                Controla stock
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.controlaLote ?? false}
                  onChange={(e) => set('controlaLote', e.target.checked)}
                />
                Controla lote
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.controlaVencimiento ?? false}
                  onChange={(e) => {
                    set('controlaVencimiento', e.target.checked);
                    if (e.target.checked) set('controlaLote', true);
                  }}
                />
                Controla vencimiento
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={editing.activo ?? true}
                  onChange={(e) => set('activo', e.target.checked)}
                />
                Producto activo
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
