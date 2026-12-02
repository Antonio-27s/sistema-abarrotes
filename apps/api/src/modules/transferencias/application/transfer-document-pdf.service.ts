import { Injectable } from '@nestjs/common';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
const t = (v: unknown) => String(v ?? '');
const n = (v: unknown) => Number(v ?? 0);
@Injectable()
export class TransferDocumentPdfService {
  async generate(data: Record<string, unknown>) {
    const pdf = await PDFDocument.create(),
      regular = await pdf.embedFont(StandardFonts.Helvetica),
      bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let page = pdf.addPage([595.28, 841.89]),
      y = 800;
    const write = (value: string, x = 42, size = 9, font: PDFFont = regular) =>
      page.drawText(this.safe(value), { x, y, size, font, color: rgb(0.08, 0.12, 0.1) });
    const line = () =>
      page.drawLine({ start: { x: 42, y }, end: { x: 553, y }, thickness: 1, color: rgb(0.75, 0.78, 0.76) });
    write('DOCUMENTO DE TRANSFERENCIA', 42, 15, bold);
    write(`TR-${t(data.number).padStart(8, '0')}`, 420, 13, bold);
    y -= 23;
    write(
      `Estado: ${t(data.status)} · Entrega estimada: ${t(data.expectedDeliveryDate) || 'Sin fecha'}${data.overdue ? ' · ATRASADA' : ''}`,
      42,
      10,
      bold,
    );
    write(`Creación: ${new Date(t(data.createdAt)).toLocaleString('es-PE')}`, 315);
    y -= 22;
    write(`Origen: ${t(data.sourceBranch)} / ${t(data.sourceWarehouse)}`, 42, 10);
    y -= 16;
    write(`Destino: ${t(data.targetBranch)} / ${t(data.targetWarehouse)}`, 42, 10);
    y -= 16;
    write(
      `Creó: ${t(data.creator)} · Despachó: ${t(data.sender) || '-'} · Recibió: ${t(data.receiver) || '-'}`,
      42,
      8,
    );
    y -= 20;
    line();
    y -= 16;
    write('Producto / lote', 42, 9, bold);
    write('Solic.', 350, 9, bold);
    write('Enviado', 420, 9, bold);
    write('Proces.', 480, 9, bold);
    write('Acept.', 530, 9, bold);
    y -= 15;
    for (const raw of Array.isArray(data.items) ? data.items : []) {
      const item = raw as Record<string, unknown>;
      if (y < 110) {
        page = pdf.addPage([595.28, 841.89]);
        y = 800;
      }
      write(`${t(item.sku)} · ${this.cut(t(item.product), 43)}`, 42, 9, bold);
      write(n(item.requested).toFixed(3), 350);
      write(n(item.sent).toFixed(3), 420);
      write(n(item.received).toFixed(3), 480);
      write(n(item.accepted).toFixed(3), 530);
      y -= 14;
      for (const rawLot of Array.isArray(item.lots) ? item.lots : []) {
        const lot = rawLot as Record<string, unknown>;
        write(
          `Lote ${t(lot.lotNumber)} · vence ${t(lot.expirationDate) || 's/f'} · ${n(lot.received).toFixed(3)}/${n(lot.sent).toFixed(3)}`,
          55,
          7,
        );
        y -= 11;
      }
      y -= 4;
    }
    line();
    y -= 20;
    write('HISTORIAL DE RECEPCIONES', 42, 10, bold);
    y -= 16;
    for (const raw of Array.isArray(data.receptions) ? data.receptions : []) {
      const r = raw as Record<string, unknown>;
      write(
        `${new Date(t(r.date)).toLocaleString('es-PE')} · ${t(r.user)} · ${t(r.observation)}`,
        42,
        8,
        bold,
      );
      y -= 13;
      for (const rawItem of Array.isArray(r.items) ? r.items : []) {
        const i = rawItem as Record<string, unknown>;
        write(`${t(i.product)}: ${n(i.quantity).toFixed(3)} · ${t(i.condition)} ${t(i.reason)}`, 55, 7);
        y -= 11;
      }
    }
    y -= 18;
    write(
      'Documento interno de movimiento de inventario y trazabilidad de mercadería en tránsito.',
      42,
      8,
      bold,
    );
    pdf.setTitle(`Transferencia TR-${t(data.number)}`);
    pdf.setProducer('Sistema de Abarrotes');
    return pdf.save();
  }
  private safe(v: string) {
    return v.replace(/[\u0000-\u001f]/g, ' ').replace(/→/g, 'a');
  }
  private cut(v: string, m: number) {
    return v.length > m ? `${v.slice(0, m - 3)}...` : v;
  }
}
