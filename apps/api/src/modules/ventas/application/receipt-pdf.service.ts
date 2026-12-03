import { Injectable } from '@nestjs/common';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const text = (value: unknown) => String(value ?? '');
const number = (value: unknown) => Number(value ?? 0);
const money = (value: unknown) => `S/ ${number(value).toFixed(2)}`;

@Injectable()
export class ReceiptPdfService {
  async generate(sale: Record<string, unknown>): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let page = pdf.addPage([595.28, 841.89]);
    let y = 800;
    const write = (value: string, x: number, size = 10, font: PDFFont = regular) => {
      page.drawText(this.safe(value), { x, y, size, font, color: rgb(0.08, 0.12, 0.1) });
    };
    write('COMPROBANTE INTERNO', 42, 15, bold);
    write(`${text(sale.series)}-${String(sale.numero ?? '').padStart(8, '0')}`, 390, 13, bold);
    y -= 24;
    write(`Fecha: ${new Date(text(sale.issuedAt)).toLocaleString('es-PE')}`, 42);
    write(`Estado: ${text(sale.status)}`, 390);
    y -= 18;
    write(`Cliente: ${text(sale.customer) || 'CLIENTE VARIOS'}`, 42, 11, bold);
    y -= 16;
    write(`Documento: ${text(sale.customerDocumentNumber) || 'Sin documento'}`, 42);
    y -= 14;
    write(`Dirección: ${text(sale.customerAddress) || '-'}`, 42);
    y -= 24;
    page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 1, color: rgb(0.75, 0.78, 0.76) });
    y -= 18;
    write('Producto', 42, 9, bold);
    write('Cant.', 330, 9, bold);
    write('P.Unit.', 390, 9, bold);
    write('Total', 490, 9, bold);
    y -= 14;
    const items = Array.isArray(sale.items) ? sale.items : [];
    for (const raw of items) {
      const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      if (y < 105) {
        page = pdf.addPage([595.28, 841.89]);
        y = 800;
        write('Continuación', 42, 11, bold);
        y -= 24;
      }
      write(this.truncate(text(item.description), 46), 42, 9);
      write(number(item.quantity).toFixed(3), 330, 9);
      write(money(item.unitPrice), 390, 9);
      write(money(item.total), 490, 9, bold);
      y -= 15;
      for (const rawLot of Array.isArray(item.lots) ? item.lots : []) {
        const lot = (rawLot && typeof rawLot === 'object' ? rawLot : {}) as Record<string, unknown>;
        write(`Lote ${text(lot.lotNumber)}: ${number(lot.quantity).toFixed(3)}`, 55, 7);
        y -= 11;
      }
    }
    y -= 8;
    page.drawLine({ start: { x: 330, y }, end: { x: 553, y }, thickness: 1, color: rgb(0.75, 0.78, 0.76) });
    y -= 18;
    write('Gravado', 370, 10);
    write(money(sale.taxableAmount), 490, 10);
    y -= 16;
    write('IGV', 370, 10);
    write(money(sale.tax), 490, 10);
    y -= 18;
    write('TOTAL', 370, 13, bold);
    write(money(sale.total), 480, 13, bold);
    y -= 30;
    write('Pagos', 42, 11, bold);
    y -= 17;
    for (const raw of Array.isArray(sale.payments) ? sale.payments : []) {
      const payment = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      write(`${text(payment.method)} ${text(payment.reference)}`.trim(), 42, 9);
      write(money(payment.amount), 220, 9);
      y -= 14;
    }
    y -= 12;
    write(
      `Vendedor: ${text(sale.cashier)} · Caja: ${text(sale.cashRegister)} · Almacén: ${text(sale.warehouse)}`,
      42,
      8,
    );
    y -= 20;
    write('Documento interno. No constituye comprobante electrónico SUNAT.', 42, 8, bold);
    pdf.setTitle(`Comprobante ${text(sale.series)}-${text(sale.numero)}`);
    pdf.setProducer('Sistema de Abarrotes');
    return pdf.save();
  }
  private safe(value: string) {
    return value.replace(/[\u0000-\u001F]/g, ' ').replace(/S\/\s/g, 'S/ ');
  }
  private truncate(value: string, max: number) {
    return value.length > max ? `${value.slice(0, max - 3)}...` : value;
  }
}
