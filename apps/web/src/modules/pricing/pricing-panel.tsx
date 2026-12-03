'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch, reportError } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';
type Product = { id: string; sku: string; nombre: string; precioVenta: number };
type Presentation = {
  id: string;
  code: string;
  name: string;
  barcode?: string;
  unitCode: string;
  unit: string;
  conversionFactor: number;
  salePrice: number;
  active: boolean;
};
type PriceList = {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
  active: boolean;
  items: number;
};
type PriceItem = {
  productId: string;
  sku: string;
  product: string;
  presentationId?: string;
  presentation?: string;
  price: number;
};
export function PricingPanel() {
  const { branch, can } = useAuth();
  const canEdit = can('PRECIOS.EDITAR');
  const [products, setProducts] = useState<Product[]>([]);
  const [lists, setLists] = useState<PriceList[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [selectedList, setSelectedList] = useState<PriceList | null>(null);
  const [listItems, setListItems] = useState<PriceItem[]>([]);
  const [presentationOpen, setPresentationOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    if (!branch) return;
    const [p, l] = await Promise.all([
      apiFetch<{ data: Product[] }>('/products?limit=200'),
      apiFetch<{ data: PriceList[] }>(`/pricing/lists?branchId=${branch.id}`),
    ]);
    setProducts(p.data);
    setLists(l.data);
  }, [branch]);
  useEffect(() => {
    load().catch((e) => setNotice(reportError(e, 'PricingPanel')));
  }, [load]);
  useEffect(() => {
    if (selectedProduct) {
      apiFetch<{ data: Presentation[] }>(`/pricing/products/${selectedProduct}/presentations`)
        .then((x) => setPresentations(x.data))
        .catch((e) => setNotice(reportError(e, 'PricingPanel.presentations')));
    } else setPresentations([]);
  }, [selectedProduct]);
  async function openList(x: PriceList) {
    try {
      setSelectedList(x);
      const r = await apiFetch<{ data: PriceItem[] }>(`/pricing/lists/${x.id}/items`);
      setListItems(r.data);
    } catch (e) {
      setNotice(reportError(e, 'PricingPanel.openList'));
    }
  }
  async function savePresentation(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      await apiFetch('/pricing/presentations', {
        method: 'POST',
        body: JSON.stringify({
          productId: Number(selectedProduct),
          code: d.get('code'),
          name: d.get('name'),
          barcode: d.get('barcode') || undefined,
          unitCode: d.get('unitCode'),
          conversionFactor: Number(d.get('factor')),
          salePrice: Number(d.get('price')),
        }),
      });
      setPresentationOpen(false);
      const r = await apiFetch<{ data: Presentation[] }>(
        `/pricing/products/${selectedProduct}/presentations`,
      );
      setPresentations(r.data);
      setNotice('Presentación guardada');
    } catch (e) {
      setNotice(reportError(e, 'PricingPanel.savePresentation'));
    }
  }
  async function createList() {
    if (!branch) return;
    const name = prompt('Nombre de la lista');
    if (!name) return;
    const code = prompt('Código', 'MAYORISTA');
    if (!code) return;
    try {
      await apiFetch('/pricing/lists', {
        method: 'POST',
        body: JSON.stringify({ branchId: Number(branch.id), code, name, isDefault: false, items: [] }),
      });
      await load();
    } catch (e) {
      setNotice(reportError(e, 'PricingPanel.createList'));
    }
  }
  async function saveList() {
    if (!selectedList || !branch) return;
    try {
      await apiFetch('/pricing/lists', {
        method: 'POST',
        body: JSON.stringify({
          id: Number(selectedList.id),
          branchId: Number(branch.id),
          code: selectedList.code,
          name: selectedList.name,
          isDefault: selectedList.isDefault,
          active: selectedList.active,
          items: listItems.map((x) => ({
            productId: Number(x.productId),
            presentationId: x.presentationId ? Number(x.presentationId) : null,
            price: Number(x.price),
          })),
        }),
      });
      setNotice('Lista de precios guardada');
      await load();
    } catch (e) {
      setNotice(reportError(e, 'PricingPanel.saveList'));
    }
  }
  async function addPrice() {
    const productId = prompt(
      `ID del producto:\n${products
        .slice(0, 30)
        .map((x) => `${x.id}: ${x.nombre}`)
        .join('\n')}`,
    );
    if (!productId) return;
    const p = products.find((x) => String(x.id) === productId);
    if (!p) return setNotice('Producto inexistente');
    try {
      const result = await apiFetch<{ data: Presentation[] }>(`/pricing/products/${p.id}/presentations`);
      const presentationId = result.data.length
        ? prompt(
            `Presentación opcional (vacío = unidad base):\n${result.data.map((x) => `${x.id}: ${x.name}`).join('\n')}`,
          )
        : '';
      const presentation = result.data.find((x) => String(x.id) === presentationId);
      setListItems((x) => [
        ...x,
        {
          productId: String(p.id),
          sku: p.sku,
          product: p.nombre,
          presentationId: presentation ? String(presentation.id) : undefined,
          presentation: presentation?.name,
          price: Number(presentation?.salePrice ?? p.precioVenta),
        },
      ]);
    } catch (e) {
      setNotice(reportError(e, 'PricingPanel.addPrice'));
    }
  }
  return (
    <div className="page">
      <div className="page-title">
        <div>
          <span className="eyebrow">PRECIOS</span>
          <h1>Presentaciones y listas</h1>
          <p>Conversiones de unidades, cajas, bolsas y sacos.</p>
        </div>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <div className="pricing-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Presentaciones</h2>
              <p>El factor siempre se expresa respecto a la unidad base.</p>
            </div>
            {canEdit && (
              <button
                className="secondary"
                disabled={!selectedProduct}
                onClick={() => setPresentationOpen(true)}
              >
                Nueva presentación
              </button>
            )}
          </div>
          <select
            className="search"
            value={selectedProduct}
            onChange={(e) => setSelectedProduct(e.target.value)}
          >
            <option value="">Seleccionar producto</option>
            {products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.sku} · {x.nombre}
              </option>
            ))}
          </select>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Presentación</th>
                  <th>Unidad</th>
                  <th>Conversión</th>
                  <th>Precio</th>
                </tr>
              </thead>
              <tbody>
                {presentations.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.name}</b>
                      <small className="block">
                        {x.code} · {x.barcode}
                      </small>
                    </td>
                    <td>{x.unit}</td>
                    <td>
                      1 {x.unitCode} = {Number(x.conversionFactor)} unidades base
                    </td>
                    <td>S/ {Number(x.salePrice).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="conversion-example">
            <b>Ejemplo para abarrotes a granel</b>
            <p>
              Producto base: kilogramo. Saco de 50 kg: factor 50. Bolsa de 5 kg: factor 5. Al vender un saco,
              el inventario descuenta 50 kg.
            </p>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Listas de precios</h2>
              <p>Minorista, mayorista o por sucursal.</p>
            </div>
            {canEdit && (
              <button className="secondary" onClick={createList}>
                Nueva lista
              </button>
            )}
          </div>
          {lists.map((x) => (
            <button
              className={selectedList?.id === x.id ? 'price-list selected' : 'price-list'}
              key={x.id}
              onClick={() => openList(x)}
            >
              <span>
                <b>{x.name}</b>
                <small>
                  {x.code} · {x.items} precios
                </small>
              </span>
              <span>
                {x.isDefault && <span className="badge ok">Predeterminada</span>}
                {!x.active && <span className="badge">Inactiva</span>}
              </span>
            </button>
          ))}
        </section>
      </div>
      {selectedList && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{selectedList.name}</h2>
              <label className="check">
                <input
                  type="checkbox"
                  checked={selectedList.isDefault}
                  disabled={!canEdit}
                  onChange={(e) => setSelectedList({ ...selectedList, isDefault: e.target.checked })}
                />
                Lista predeterminada
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={selectedList.active}
                  disabled={!canEdit}
                  onChange={(e) => setSelectedList({ ...selectedList, active: e.target.checked })}
                />
                Lista activa
              </label>
            </div>
            {canEdit && (
              <div className="actions compact">
                <button className="secondary" onClick={addPrice}>
                  Agregar precio
                </button>
                <button className="primary" onClick={saveList}>
                  Guardar lista
                </button>
              </div>
            )}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Producto</th>
                  <th>Presentación</th>
                  <th>Precio</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {listItems.map((x, i) => (
                  <tr key={`${x.productId}-${x.presentationId ?? 'base'}-${i}`}>
                    <td>{x.sku}</td>
                    <td>{x.product}</td>
                    <td>{x.presentation || 'Unidad base'}</td>
                    <td>
                      <input
                        className="price-input"
                        type="number"
                        min="0"
                        step="0.01"
                        readOnly={!canEdit}
                        value={x.price}
                        onChange={(e) =>
                          setListItems((rows) =>
                            rows.map((r, j) => (j === i ? { ...r, price: e.target.valueAsNumber } : r)),
                          )
                        }
                      />
                    </td>
                    <td>
                      {canEdit && (
                        <button
                          className="close"
                          onClick={() => setListItems((rows) => rows.filter((_, j) => j !== i))}
                        >
                          ×
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {presentationOpen && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={savePresentation}>
            <div className="panel-head">
              <h2>Nueva presentación</h2>
              <button type="button" className="close" onClick={() => setPresentationOpen(false)}>
                ×
              </button>
            </div>
            <div className="form-grid">
              <label>
                Código
                <input name="code" required />
              </label>
              <label>
                Nombre
                <input name="name" placeholder="Saco 50 kg" required />
              </label>
              <label>
                Código de barras
                <input name="barcode" />
              </label>
              <label>
                Unidad
                <select name="unitCode">
                  <option value="SA">Saco</option>
                  <option value="BG">Bolsa</option>
                  <option value="BX">Caja</option>
                  <option value="PK">Paquete</option>
                  <option value="DZN">Docena</option>
                  <option value="NIU">Unidad</option>
                </select>
              </label>
              <label>
                Factor de conversión
                <input name="factor" type="number" min="0.000001" step="0.000001" placeholder="50" required />
              </label>
              <label>
                Precio de venta
                <input name="price" type="number" min="0" step="0.01" required />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setPresentationOpen(false)}>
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
