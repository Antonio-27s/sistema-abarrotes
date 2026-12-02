import { productSchema } from './product.schemas';
describe('productSchema', () => {
  const base = {
    sku: 'A1',
    nombre: 'Arroz',
    unidadMedidaCodigo: 'NIU',
    tipoAfectacionIgvCodigo: '10',
    controlaStock: true,
    controlaLote: false,
    controlaVencimiento: false,
    stockMinimo: 0,
    precioCompraReferencia: 3,
    precioVenta: 4,
    precioIncluyeIgv: true,
  };
  it('acepta producto válido', () => expect(productSchema.parse(base).sku).toBe('A1'));
  it('rechaza precio negativo', () =>
    expect(() => productSchema.parse({ ...base, precioVenta: -1 })).toThrow());
});
