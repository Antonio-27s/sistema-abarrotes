import { branchSchema, companySchema } from './configuration.schemas';
describe('configuration schemas', () => {
  it('aplica IGV 18 por defecto', () =>
    expect(
      companySchema.parse({ codigo: 'EMP', ruc: '20123456786', razonSocial: 'Empresa' }).porcentajeIgv,
    ).toBe(18));
  it('rechaza ubigeo incompleto', () =>
    expect(() =>
      branchSchema.parse({ empresaId: 1, codigo: 'LIM', nombre: 'Lima', ubigeo: '15' }),
    ).toThrow());
});
