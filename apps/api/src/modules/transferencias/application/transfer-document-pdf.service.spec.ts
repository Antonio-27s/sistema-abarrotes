import { TransferDocumentPdfService } from './transfer-document-pdf.service';
describe('TransferDocumentPdfService', () => {
  it('genera un PDF con productos, lotes y recepción', async () => {
    const bytes = await new TransferDocumentPdfService().generate({
      number: 12,
      status: 'RECIBIDA_PARCIAL',
      createdAt: new Date().toISOString(),
      sourceBranch: 'Lima',
      sourceWarehouse: 'Central',
      targetBranch: 'Norte',
      targetWarehouse: 'Tienda',
      creator: 'Ana',
      sender: 'Luis',
      items: [
        {
          sku: 'A1',
          product: 'Arroz',
          requested: 10,
          sent: 10,
          received: 5,
          lots: [{ lotNumber: 'L-1', sent: 10, received: 5 }],
        },
      ],
      receptions: [
        {
          date: new Date().toISOString(),
          user: 'Marta',
          observation: 'Conforme',
          items: [{ product: 'Arroz', quantity: 5, condition: 'CONFORME' }],
        },
      ],
    });
    expect(Buffer.from(bytes).subarray(0, 4).toString()).toBe('%PDF');
  });
});
