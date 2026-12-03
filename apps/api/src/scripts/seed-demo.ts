import { PrismaClient } from '@prisma/client';

const [passwordArg, usernameArg, apiUrlArg] = process.argv.slice(2);
const username = usernameArg ?? process.env.SEED_USERNAME ?? 'admin';
const password = passwordArg ?? process.env.SEED_PASSWORD;
const apiUrl = (apiUrlArg ?? process.env.SEED_API_URL ?? 'http://127.0.0.1:3001/api/v1').replace(/\/$/, '');

const PURCHASE_REQUEST_ID = '11111111-1111-4111-8111-111111111111';
const SALE_REQUEST_ID = '22222222-2222-4222-8222-222222222222';

const CATEGORY_DEFS = [
  { code: 'ABARROTES', name: 'Abarrotes' },
  { code: 'BEBIDAS', name: 'Bebidas' },
  { code: 'LIMPIEZA', name: 'Limpieza' },
];

const BRAND_DEFS = [
  { code: 'GENERICO', name: 'Genérico' },
  { code: 'LA-MOLINA', name: 'La Molina' },
  { code: 'BELLS', name: "Bell's" },
];

type ProductDef = {
  sku: string;
  barcode: string;
  name: string;
  category: string;
  brand: string;
  unit: string;
  price: number;
  cost: number;
  minimumStock: number;
  lot?: boolean;
  expiration?: boolean;
};

type PurchaseLineDef = {
  sku: string;
  quantity: number;
  cost: number;
  lotNumber?: string;
  manufactureDate?: string;
  expirationDate?: string;
};

const PRODUCT_DEFS: ProductDef[] = [
  {
    sku: 'ARROZ-5KG',
    barcode: '775000000001',
    name: 'Arroz extra bolsa 5 kg',
    category: 'ABARROTES',
    brand: 'LA-MOLINA',
    unit: 'NIU',
    price: 21.9,
    cost: 16.5,
    minimumStock: 5,
  },
  {
    sku: 'AZUCAR-1KG',
    barcode: '775000000002',
    name: 'Azúcar rubia 1 kg',
    category: 'ABARROTES',
    brand: 'LA-MOLINA',
    unit: 'NIU',
    price: 4.8,
    cost: 3.4,
    minimumStock: 10,
  },
  {
    sku: 'ACEITE-1L',
    barcode: '775000000003',
    name: 'Aceite vegetal 1 L',
    category: 'ABARROTES',
    brand: 'GENERICO',
    unit: 'NIU',
    price: 8.9,
    cost: 6.3,
    minimumStock: 8,
  },
  {
    sku: 'LECHE-400G',
    barcode: '775000000004',
    name: 'Leche evaporada 400 g',
    category: 'ABARROTES',
    brand: 'GENERICO',
    unit: 'NIU',
    price: 4.5,
    cost: 3.1,
    minimumStock: 12,
  },
  {
    sku: 'YOGURT-1L',
    barcode: '775000000005',
    name: 'Yogurt bebible 1 L',
    category: 'BEBIDAS',
    brand: 'LA-MOLINA',
    unit: 'NIU',
    price: 7.5,
    cost: 4.8,
    minimumStock: 8,
    lot: true,
    expiration: true,
  },
  {
    sku: 'GASEOSA-1.5L',
    barcode: '775000000006',
    name: 'Gaseosa 1.5 L',
    category: 'BEBIDAS',
    brand: 'GENERICO',
    unit: 'NIU',
    price: 7,
    cost: 4.8,
    minimumStock: 12,
  },
  {
    sku: 'DETERGENTE-900G',
    barcode: '775000000007',
    name: 'Detergente en polvo 900 g',
    category: 'LIMPIEZA',
    brand: 'BELLS',
    unit: 'NIU',
    price: 9.9,
    cost: 6.8,
    minimumStock: 6,
  },
  {
    sku: 'GALLETAS-SODA',
    barcode: '775000000008',
    name: 'Galletas de soda paquete',
    category: 'ABARROTES',
    brand: 'GENERICO',
    unit: 'NIU',
    price: 3.5,
    cost: 2.2,
    minimumStock: 15,
  },
];

const PRESENTATION_DEFS = [
  {
    productSku: 'ACEITE-1L',
    code: 'CAJA-12',
    name: 'Caja x 12',
    unitCode: 'BX',
    factor: 12,
    price: 99,
  },
  {
    productSku: 'GASEOSA-1.5L',
    code: 'PACK-6',
    name: 'Pack x 6',
    unitCode: 'PK',
    factor: 6,
    price: 39,
  },
];

const PURCHASE_LINES: PurchaseLineDef[] = [
  { sku: 'ARROZ-5KG', quantity: 40, cost: 16.5 },
  { sku: 'AZUCAR-1KG', quantity: 60, cost: 3.4 },
  { sku: 'ACEITE-1L', quantity: 48, cost: 6.3 },
  { sku: 'LECHE-400G', quantity: 72, cost: 3.1 },
  {
    sku: 'YOGURT-1L',
    quantity: 24,
    cost: 4.8,
    lotNumber: 'LOT-DEMO-001',
    manufactureDate: dateFromNow(-30),
    expirationDate: dateFromNow(20),
  },
  {
    sku: 'YOGURT-1L',
    quantity: 24,
    cost: 4.8,
    lotNumber: 'LOT-DEMO-002',
    manufactureDate: dateFromNow(-15),
    expirationDate: dateFromNow(60),
  },
  { sku: 'GASEOSA-1.5L', quantity: 48, cost: 4.8 },
  { sku: 'DETERGENTE-900G', quantity: 30, cost: 6.8 },
  { sku: 'GALLETAS-SODA', quantity: 50, cost: 2.2 },
];

type ApiOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
};

type ProductRow = { id: string | number; sku: string };
type CatalogRow = { id: string | number; codigo: string };
type WarehouseRow = { id: string | number; codigo: string };
type PresentationRow = { id: string | number; code: string };
type PriceListRow = { id: string | number; code: string };
type SupplierRow = { id: string | number; codigo: string };
type CustomerRow = { id: string | number; documentNumber: string };
type CashRegisterRow = {
  id: string | number;
  code: string;
  openShiftId?: string | number | null;
};

let prisma: PrismaClient | null = null;
let accessToken = '';
let branchId = 0;

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function dateFromNow(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function numericId(value: string | number | undefined, label: string) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error(`No se pudo resolver el ID de ${label}`);
  return id;
}

async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? (options.body === undefined ? 'GET' : 'POST');
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (options.auth !== false && accessToken) headers.set('authorization', `Bearer ${accessToken}`);
  if (options.auth !== false && branchId) headers.set('x-branch-id', String(branchId));

  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error(
      `No se pudo conectar con la API en ${apiUrl}. Inicia el servidor con "pnpm dev" o indica otra URL.`,
    );
  }

  const text = await response.text();
  let payload: {
    data?: unknown;
    message?: string | string[];
    error?: { message?: string | string[]; code?: string };
    meta?: { requestId?: string };
  } | null = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      const detail = text.replace(/\s+/g, ' ').trim().slice(0, 240);
      throw new Error(
        `${method} ${path}: la API respondió HTTP ${response.status} con un formato no JSON${detail ? `: ${detail}` : ''}`,
      );
    }
  }
  if (!response.ok) {
    const message = payload?.error?.message ?? payload?.message ?? response.statusText;
    const requestId = payload?.meta?.requestId;
    throw new Error(
      `${method} ${path}: HTTP ${response.status} ${Array.isArray(message) ? message.join(', ') : message}${requestId ? ` (requestId: ${requestId})` : ''}`,
    );
  }
  return (payload?.data ?? payload) as T;
}

async function ensureCategory(code: string, name: string, existing: CatalogRow[]) {
  const found = existing.find((row) => row.codigo === code);
  if (found) return numericId(found.id, `categoría ${code}`);
  const rows = await api<Array<{ id: string | number }>>('/products/categories', {
    method: 'POST',
    body: { codigo: code, nombre: name },
  });
  return numericId(rows[0]?.id, `categoría ${code}`);
}

async function ensureBrand(code: string, name: string, existing: CatalogRow[]) {
  const found = existing.find((row) => row.codigo === code);
  if (found) return numericId(found.id, `marca ${code}`);
  const rows = await api<Array<{ id: string | number }>>('/products/brands', {
    method: 'POST',
    body: { codigo: code, nombre: name },
  });
  return numericId(rows[0]?.id, `marca ${code}`);
}

async function ensureWarehouse(code: string, name: string, existing: WarehouseRow[]) {
  const found = existing.find((row) => row.codigo === code);
  if (found) return numericId(found.id, `almacén ${code}`);
  const rows = await api<Array<{ id: string | number }>>('/inventory/warehouses', {
    method: 'POST',
    body: { branchId, codigo: code, nombre: name, activo: true },
  });
  return numericId(rows[0]?.id, `almacén ${code}`);
}

async function ensureCustomer(documentNumber: string, body: Record<string, unknown>) {
  const rows = await api<CustomerRow[]>(`/customers?q=${encodeURIComponent(documentNumber)}`);
  const found = rows.find((row) => row.documentNumber === documentNumber);
  if (found) return numericId(found.id, `cliente ${documentNumber}`);
  const created = await api<{ id: string | number }>('/customers', { method: 'POST', body });
  return numericId(created.id, `cliente ${documentNumber}`);
}

async function loadCashRegister() {
  const rows = await api<CashRegisterRow[]>(`/cash/registers?branchId=${branchId}`);
  return rows.find((row) => row.code === 'CAJA-DEMO');
}

async function main() {
  if (!password) {
    throw new Error('Uso: pnpm seed:demo <contraseña> [usuario] [apiUrl]');
  }
  if (process.env.NODE_ENV === 'production' && process.env.SEED_DEMO_ALLOW !== '1') {
    throw new Error('seed:demo es solo para desarrollo. Define SEED_DEMO_ALLOW=1 para forzar su ejecución.');
  }

  const session = await api<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    auth: false,
    body: { identifier: username, password },
  });
  accessToken = session.accessToken;

  const profile = await api<{
    id: string | number;
    name: string;
    branches: Array<{ id: string | number; code: string; name: string }>;
  }>('/auth/me');
  const branch =
    profile.branches.find((item) => item.code === process.env.SEED_BRANCH_CODE) ?? profile.branches[0];
  if (!branch) throw new Error('El usuario no tiene sucursales asignadas');
  branchId = numericId(branch.id, 'sucursal');

  prisma = new PrismaClient();

  // Las series no tienen endpoint público; se siembran directamente y sin duplicar.
  await prisma.$executeRaw`
    INSERT INTO configuracion.serie_comprobante
      (sucursal_id, tipo_comprobante_codigo, serie, ultimo_numero, longitud_numero)
    VALUES
      (${branchId}, '01', 'F001', 0, 8),
      (${branchId}, '03', 'B001', 0, 8),
      (${branchId}, 'NV', 'NV01', 0, 8)
    ON CONFLICT DO NOTHING`;

  const catalogs = await api<{ categories: CatalogRow[]; brands: CatalogRow[] }>('/products/catalogs');
  const categoryIds = new Map<string, number>();
  for (const category of CATEGORY_DEFS) {
    categoryIds.set(category.code, await ensureCategory(category.code, category.name, catalogs.categories));
  }
  const brandIds = new Map<string, number>();
  for (const brand of BRAND_DEFS) {
    brandIds.set(brand.code, await ensureBrand(brand.code, brand.name, catalogs.brands));
  }

  const productIds = new Map<string, number>();
  for (const product of PRODUCT_DEFS) {
    const rows = await api<ProductRow[]>(`/products?q=${encodeURIComponent(product.sku)}&limit=20`);
    const found = rows.find((row) => row.sku === product.sku);
    if (found) {
      productIds.set(product.sku, numericId(found.id, `producto ${product.sku}`));
      continue;
    }
    const created = await api<Array<{ id: string | number }>>('/products', {
      method: 'POST',
      body: {
        sku: product.sku,
        codigoBarras: product.barcode,
        nombre: product.name,
        categoriaId: categoryIds.get(product.category),
        marcaId: brandIds.get(product.brand),
        unidadMedidaCodigo: product.unit,
        tipoAfectacionIgvCodigo: '10',
        controlaStock: true,
        controlaLote: product.lot ?? false,
        controlaVencimiento: product.expiration ?? false,
        stockMinimo: product.minimumStock,
        precioCompraReferencia: product.cost,
        precioVenta: product.price,
        precioIncluyeIgv: true,
        activo: true,
      },
    });
    productIds.set(product.sku, numericId(created[0]?.id, `producto ${product.sku}`));
  }

  const warehouseRows = await api<WarehouseRow[]>(`/inventory/warehouses?branchId=${branchId}`);
  const warehouseIds = new Map<string, number>();
  for (const warehouse of [
    { code: 'ALM-01', name: 'Almacén principal' },
    { code: 'ALM-02', name: 'Almacén secundario' },
  ]) {
    warehouseIds.set(warehouse.code, await ensureWarehouse(warehouse.code, warehouse.name, warehouseRows));
  }

  const presentationIds = new Map<string, number>();
  for (const presentation of PRESENTATION_DEFS) {
    const productId = numericId(productIds.get(presentation.productSku), presentation.productSku);
    const rows = await api<PresentationRow[]>(`/pricing/products/${productId}/presentations`);
    const found = rows.find((row) => row.code === presentation.code);
    if (found) {
      presentationIds.set(
        `${presentation.productSku}:${presentation.code}`,
        numericId(found.id, `presentación ${presentation.code}`),
      );
      continue;
    }
    const created = await api<{ id: string | number }>('/pricing/presentations', {
      method: 'POST',
      body: {
        productId,
        code: presentation.code,
        name: presentation.name,
        unitCode: presentation.unitCode,
        conversionFactor: presentation.factor,
        salePrice: presentation.price,
        active: true,
      },
    });
    presentationIds.set(
      `${presentation.productSku}:${presentation.code}`,
      numericId(created.id, `presentación ${presentation.code}`),
    );
  }

  const priceLists = await api<PriceListRow[]>(`/pricing/lists?branchId=${branchId}`);
  const existingPriceList = priceLists.find((row) => row.code === 'LP-DEMO');
  const priceItems: Array<{ productId: number; presentationId: number | null; price: number }> =
    PRODUCT_DEFS.map((product) => ({
      productId: numericId(productIds.get(product.sku), product.sku),
      presentationId: null,
      price: product.price,
    }));
  for (const presentation of PRESENTATION_DEFS) {
    priceItems.push({
      productId: numericId(productIds.get(presentation.productSku), presentation.productSku),
      presentationId: numericId(
        presentationIds.get(`${presentation.productSku}:${presentation.code}`),
        presentation.code,
      ),
      price: presentation.price,
    });
  }
  const priceList = await api<{ id: string | number }>('/pricing/lists', {
    method: 'POST',
    body: {
      id: existingPriceList ? numericId(existingPriceList.id, 'lista de precios') : undefined,
      branchId,
      code: 'LP-DEMO',
      name: 'Lista demo',
      isDefault: true,
      active: true,
      items: priceItems,
    },
  });
  const priceListId = numericId(priceList.id, 'lista de precios');

  const supplierRows = await api<SupplierRow[]>('/suppliers?q=DIST-DEMO');
  let supplierId: number;
  const existingSupplier = supplierRows.find((row) => row.codigo === 'DIST-DEMO');
  if (existingSupplier) {
    supplierId = numericId(existingSupplier.id, 'proveedor demo');
  } else {
    const supplier = await api<{ id: string | number }>('/suppliers', {
      method: 'POST',
      body: {
        codigo: 'DIST-DEMO',
        tipoDocumentoCodigo: '6',
        numeroDocumento: '20123456786',
        razonSocial: 'Distribuidora Demo S.A.C.',
        nombreComercial: 'Distribuidora Demo',
        direccion: 'Av. Industrial 456',
        telefono: '014445555',
        email: 'ventas@distribuidorademo.pe',
        contacto: 'Carlos Demo',
        telefonoContacto: '999888777',
        diasCredito: 30,
        activo: true,
      },
    });
    supplierId = numericId(supplier.id, 'proveedor demo');
  }

  const paymentMethods = await api<Array<{ id: string | number; codigo: string }>>(
    '/purchases/payment-methods',
  );
  const cashMethod = paymentMethods.find((method) => method.codigo === 'EFECTIVO');
  if (!cashMethod) throw new Error('No existe el método de pago EFECTIVO');
  const paymentMethodId = numericId(cashMethod.id, 'método de pago');

  const purchaseDetails = PURCHASE_LINES.map((line) => ({
    productId: numericId(productIds.get(line.sku), line.sku),
    quantity: line.quantity,
    unitCost: line.cost,
    discount: 0,
    lotNumber: line.lotNumber,
    manufactureDate: line.manufactureDate,
    expirationDate: line.expirationDate,
  }));
  let purchaseTotal = 0;
  for (const line of purchaseDetails) {
    const base = round2(line.quantity * line.unitCost - line.discount);
    purchaseTotal = round2(purchaseTotal + base + round2(base * 0.18));
  }
  const purchase = await api<{ id: string; total: number; balance: number }>('/purchases', {
    method: 'POST',
    headers: { 'idempotency-key': PURCHASE_REQUEST_ID },
    body: {
      branchId,
      warehouseId: numericId(warehouseIds.get('ALM-01'), 'almacén principal'),
      supplierId,
      voucherType: '01',
      series: 'F001',
      number: '00000001',
      issueDate: dateFromNow(0),
      details: purchaseDetails,
      payments: [
        {
          paymentMethodId,
          amount: round2(purchaseTotal / 2),
          reference: 'PAGO-DEMO',
        },
      ],
    },
  });

  let cashRegister = await loadCashRegister();
  if (!cashRegister) {
    await api('/cash/registers', {
      method: 'POST',
      body: { branchId, code: 'CAJA-DEMO', name: 'Caja demo', active: true },
    });
    cashRegister = await loadCashRegister();
  }
  if (!cashRegister) throw new Error('No se pudo crear la caja demo');
  const cashRegisterId = numericId(cashRegister.id, 'caja demo');

  let shiftId = cashRegister.openShiftId ? numericId(cashRegister.openShiftId, 'turno demo') : null;
  if (shiftId) {
    const rows = await prisma.$queryRaw<Array<{ usuario_apertura_id: bigint }>>`
      SELECT usuario_apertura_id FROM ventas.turno_caja WHERE id = ${shiftId}`;
    if (rows[0] && Number(rows[0].usuario_apertura_id) !== Number(profile.id)) {
      throw new Error('La caja demo tiene un turno abierto por otro usuario. Ciérralo y vuelve a ejecutar.');
    }
  }
  if (!shiftId) {
    await api('/cash/shifts/open', {
      method: 'POST',
      body: { branchId, cashRegisterId, openingAmount: 100 },
    });
    cashRegister = await loadCashRegister();
    shiftId = cashRegister?.openShiftId ? numericId(cashRegister.openShiftId, 'turno demo') : null;
  }
  if (!shiftId) throw new Error('No se pudo abrir el turno de caja demo');

  const retailCustomerId = await ensureCustomer('12345678', {
    code: 'CLI-DEMO-DNI',
    documentType: '1',
    documentNumber: '12345678',
    firstNames: 'María',
    lastName: 'Quispe',
    secondLastName: 'Rojas',
    address: 'Av. Demo 123',
    phone: '999999999',
  });
  await ensureCustomer('20654321095', {
    code: 'CLI-DEMO-RUC',
    documentType: '6',
    documentNumber: '20654321095',
    businessName: 'Cliente Demo Empresa S.A.C.',
    address: 'Jr. Comercio 456',
    phone: '014445566',
  });

  const saleItems = [
    {
      productId: numericId(productIds.get('ARROZ-5KG'), 'ARROZ-5KG'),
      presentationId: null,
      quantity: 1,
      conversionFactor: 1,
      unitPrice: 21.9,
      discount: 0,
    },
    {
      productId: numericId(productIds.get('ACEITE-1L'), 'ACEITE-1L'),
      presentationId: numericId(presentationIds.get('ACEITE-1L:CAJA-12'), 'CAJA-12'),
      quantity: 1,
      conversionFactor: 12,
      unitPrice: 99,
      discount: 0,
    },
    {
      productId: numericId(productIds.get('YOGURT-1L'), 'YOGURT-1L'),
      presentationId: null,
      quantity: 2,
      conversionFactor: 1,
      unitPrice: 7.5,
      discount: 0,
    },
  ];
  const saleTotal = round2(
    saleItems.reduce((total, item) => total + item.quantity * item.unitPrice - item.discount, 0),
  );
  const sale = await api<{ id: string; voucherNumber: string }>('/sales', {
    method: 'POST',
    headers: { 'idempotency-key': SALE_REQUEST_ID },
    body: {
      branchId,
      warehouseId: numericId(warehouseIds.get('ALM-01'), 'almacén principal'),
      priceListId,
      cashShiftId: shiftId,
      customerId: retailCustomerId,
      voucherType: '03',
      series: 'B001',
      items: saleItems,
      payments: [{ paymentMethodId, amount: saleTotal }],
    },
  });

  console.log(
    JSON.stringify(
      {
        sucursal: { id: branchId, codigo: branch.code, nombre: branch.name },
        productos: PRODUCT_DEFS.length,
        almacenes: Array.from(warehouseIds.keys()),
        listaPrecioId: priceListId,
        proveedorId: supplierId,
        compra: purchase,
        cajaId: cashRegisterId,
        turnoId: shiftId,
        venta: sale,
      },
      null,
      2,
    ),
  );
  console.log('\nSeed demo completado. Ya puedes revisar el panel y el POS con estos datos.');
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? (error.stack ?? error.message) : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (prisma) await prisma.$disconnect().catch(() => undefined);
  });
