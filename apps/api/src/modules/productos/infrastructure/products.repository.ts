import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service';
@Injectable()
export class ProductsRepository {
  constructor(private readonly db: PrismaService) {}
  search(q: string, take: number, listId: number | null) {
    return this.db.$queryRaw(
      Prisma.sql`SELECT p.id,p.uuid::text AS uuid,p.sku,p.codigo_barras AS "codigoBarras",p.nombre,p.descripcion,p.categoria_id AS "categoriaId",c.nombre AS categoria,p.marca_id AS "marcaId",m.nombre AS marca,p.unidad_medida_codigo AS "unidadMedidaCodigo",p.tipo_afectacion_igv_codigo AS "tipoAfectacionIgvCodigo",p.controla_stock AS "controlaStock",p.controla_lote AS "controlaLote",p.controla_vencimiento AS "controlaVencimiento",p.stock_minimo AS "stockMinimo",p.precio_compra_referencia AS "precioCompraReferencia",maestros.fn_precio_venta(p.id,NULL,${listId}::bigint) AS "precioVenta",p.precio_incluye_igv AS "precioIncluyeIgv",p.activo FROM maestros.producto p LEFT JOIN maestros.categoria_producto c ON c.id=p.categoria_id LEFT JOIN maestros.marca m ON m.id=p.marca_id WHERE (${q}='' OR p.nombre ILIKE ${`%${q}%`} OR p.sku ILIKE ${`%${q}%`} OR p.codigo_barras=${q} OR EXISTS(SELECT 1 FROM maestros.producto_presentacion pp WHERE pp.producto_id=p.id AND pp.activo AND (pp.codigo_barras=${q} OR pp.nombre ILIKE ${`%${q}%`}))) ORDER BY p.nombre LIMIT ${take}`,
    );
  }
  async catalogs() {
    const [categories, brands, units, taxes] = await Promise.all([
      this.db.$queryRaw`SELECT id,codigo,nombre,activo FROM maestros.categoria_producto ORDER BY nombre`,
      this.db.$queryRaw`SELECT id,codigo,nombre,activo FROM maestros.marca ORDER BY nombre`,
      this.db
        .$queryRaw`SELECT codigo,nombre,simbolo,permite_decimales AS "permiteDecimales" FROM maestros.unidad_medida WHERE activo ORDER BY nombre`,
      this.db
        .$queryRaw`SELECT codigo,nombre,categoria FROM maestros.tipo_afectacion_igv WHERE activo ORDER BY codigo`,
    ]);
    return { categories, brands, units, taxes };
  }
  execute(functionName: 'producto' | 'categoria' | 'marca', data: object, userId: number, requestId: string) {
    const payload = JSON.stringify(data);
    if (functionName === 'producto')
      return this.db.$queryRaw(
        Prisma.sql`SELECT maestros.sp_guardar_producto(${payload}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
      );
    if (functionName === 'categoria')
      return this.db.$queryRaw(
        Prisma.sql`SELECT maestros.sp_guardar_categoria(${payload}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
      );
    return this.db.$queryRaw(
      Prisma.sql`SELECT maestros.sp_guardar_marca(${payload}::jsonb,${userId}::bigint,${requestId}::uuid) AS id`,
    );
  }
}
