import { customerSchema } from './customer.schemas';
describe('customerSchema', () => {
  it('exige razón social para RUC', () =>
    expect(() =>
      customerSchema.parse({ code: 'C1', documentType: '6', documentNumber: '20123456786' }),
    ).toThrow());
  it('acepta cliente sin documento', () =>
    expect(customerSchema.parse({ code: 'VARIOS', documentType: '0' }).documentType).toBe('0'));
});
