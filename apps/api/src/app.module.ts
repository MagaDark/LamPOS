import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { HealthModule } from "./modules/health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { MenuModule } from "./modules/menu/menu.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { KdsModule } from "./modules/kds/kds.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { RedisModule } from "./modules/redis/redis.module";
import { IdempotencyModule } from "./modules/idempotency/idempotency.module";
import { ShiftsModule } from "./modules/shifts/shifts.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { PrintModule } from "./modules/print/print.module";
import { JwtAuthGuard } from "./common/jwt-auth.guard";
import { RolesGuard } from "./common/roles.guard";
import { PinGuard } from "./common/pin.guard";
import { AuditInterceptor } from "./common/audit.interceptor";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.register({}),
    HealthModule,
    AuthModule,
    MenuModule,
    OrdersModule,
    KdsModule,
    RedisModule,
    IdempotencyModule,
    PaymentsModule,
    ShiftsModule,
    ReportsModule,
    PrintModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PinGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
