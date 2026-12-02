import { ReceiptPdfService } from './receipt-pdf.service';
describe('ReceiptPdfService', () => {
  it('genera un PDF válido con detalle y pagos', async () => {
    const service = new ReceiptPdfService();
    const bytes = await service.generate({
      series: 'B001',
      numero: 1,
      issuedAt: '2026-12-01T10:00:00Z',
      status: 'EMITIDA',
      customer: 'Cliente',
      taxableAmount: 10,
      tax: 1.8,
      total: 11.8,
      cashier: 'Caja',
      cashRegister: 'Caja 1',
      warehouse: 'Principal',
      items: [{ description: 'Arroz', quantity: 1, unitPrice: 11.8, total: 11.8 }],
      payments: [{ method: 'Efectivo', amount: 11.8 }],
    });
    expect(Buffer.from(bytes).subarray(0, 4).toString()).toBe('%PDF');
    expect(bytes.length).toBeGreaterThan(500);
  });
});
