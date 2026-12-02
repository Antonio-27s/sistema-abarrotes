import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { PresentationInput, PriceListInput } from '../dto/pricing.schemas';
import { PricingRepository } from '../infrastructure/pricing.repository';
@Injectable()
export class PricingService {
  constructor(private readonly repository: PricingRepository) {}
  presentations(product: number, list: number | null) {
    return this.repository.presentations(product, list);
  }
  lists(branch: number) {
    return this.repository.lists(branch);
  }
  items(list: number) {
    return this.repository.items(list);
  }
  savePresentation(x: PresentationInput, user: number) {
    return this.repository.save(
      'presentation',
      {
        id: x.id,
        producto_id: x.productId,
        codigo: x.code,
        nombre: x.name,
        codigo_barras: x.barcode,
        unidad_medida_codigo: x.unitCode,
        factor_conversion: x.conversionFactor,
        precio_venta: x.salePrice,
        activo: x.active,
      },
      user,
      randomUUID(),
    );
  }
  saveList(x: PriceListInput, user: number) {
    return this.repository.save(
      'list',
      {
        id: x.id,
        sucursal_id: x.branchId,
        codigo: x.code,
        nombre: x.name,
        es_predeterminada: x.isDefault,
        activo: x.active,
        items: x.items.map((i) => ({
          producto_id: i.productId,
          presentacion_id: i.presentationId,
          precio: i.price,
        })),
      },
      user,
      randomUUID(),
    );
  }
}
