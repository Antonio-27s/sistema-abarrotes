import { saveSupplierSchema } from './supplier.schemas';
describe('saveSupplierSchema', () => {
  it('aplica valores iniciales', () => {
    const value = saveSupplierSchema.parse({
      codigo: 'PROV-1',
      numeroDocumento: '20123456786',
      razonSocial: 'Proveedor SAC',
    });
    expect(value.tipoDocumentoCodigo).toBe('6');
    expect(value.diasCredito).toBe(0);
  });
  it('rechaza correo inválido', () => {
    expect(() =>
      saveSupplierSchema.parse({
        codigo: 'P',
        numeroDocumento: '20123456786',
        razonSocial: 'Proveedor',
        email: 'incorrecto',
      }),
    ).toThrow();
  });
});
