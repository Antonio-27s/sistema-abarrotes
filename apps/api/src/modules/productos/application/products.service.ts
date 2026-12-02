import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { BrandInput, CategoryInput, ProductInput } from '../dto/product.schemas';
import { ProductsRepository } from '../infrastructure/products.repository';
@Injectable()
export class ProductsService {
  constructor(private readonly repository: ProductsRepository) {}
  search(q: string, limit: number, listId: number | null) {
    return this.repository.search(q, Math.min(Math.max(limit || 50, 1), 200), listId);
  }
  catalogs() {
    return this.repository.catalogs();
  }
  saveProduct(x: ProductInput, userId: number) {
    return this.repository.execute(
      'producto',
      {
        id: x.id,
        sku: x.sku,
        codigo_barras: x.codigoBarras,
        nombre: x.nombre,
        descripcion: x.descripcion,
        categoria_id: x.categoriaId,
        marca_id: x.marcaId,
        unidad_medida_codigo: x.unidadMedidaCodigo,
        tipo_afectacion_igv_codigo: x.tipoAfectacionIgvCodigo,
        controla_stock: x.controlaStock,
        controla_lote: x.controlaLote,
        controla_vencimiento: x.controlaVencimiento,
        stock_minimo: x.stockMinimo,
        precio_compra_referencia: x.precioCompraReferencia,
        precio_venta: x.precioVenta,
        precio_incluye_igv: x.precioIncluyeIgv,
        activo: x.activo,
      },
      userId,
      randomUUID(),
    );
  }
  saveCategory(x: CategoryInput, userId: number) {
    return this.repository.execute(
      'categoria',
      {
        id: x.id,
        codigo: x.codigo,
        nombre: x.nombre,
        categoria_padre_id: x.categoriaPadreId,
        activo: x.activo,
      },
      userId,
      randomUUID(),
    );
  }
  saveBrand(x: BrandInput, userId: number) {
    return this.repository.execute('marca', x, userId, randomUUID());
  }
}
