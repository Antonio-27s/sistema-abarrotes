import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { validateEnvironment } from './config/environment';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { HealthModule } from './modules/configuracion/health.module';
import { ProductsModule } from './modules/productos/products.module';
import { SalesModule } from './modules/ventas/sales.module';
import { AuthModule } from './modules/auth/auth.module';
import { ConfigurationModule } from './modules/configuracion/configuration.module';
import { AdministrationModule } from './modules/seguridad/administration.module';
import { InventoryModule } from './modules/inventario/inventory.module';
import { SuppliersModule } from './modules/proveedores/suppliers.module';
import { PurchasesModule } from './modules/compras/purchases.module';
import { CashModule } from './modules/caja/cash.module';
import { CustomersModule } from './modules/clientes/customers.module';
import { ReportsModule } from './modules/reportes/reports.module';
import { PricingModule } from './modules/precios/pricing.module';
import { LotsModule } from './modules/lotes/lots.module';
import { TransfersModule } from './modules/transferencias/transfers.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
        redact: ['req.headers.authorization', 'req.headers.cookie'],
      },
    }),
    DatabaseModule,
    AuthModule,
    ConfigurationModule,
    AdministrationModule,
    HealthModule,
    ProductsModule,
    InventoryModule,
    SuppliersModule,
    PurchasesModule,
    CashModule,
    CustomersModule,
    ReportsModule,
    PricingModule,
    LotsModule,
    TransfersModule,
    SalesModule,
  ],
})
export class AppModule {}
