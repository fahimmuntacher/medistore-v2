import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from "@nestjs/core";
import { LoggerModule } from "nestjs-pino";
import { ZodSerializerInterceptor, ZodValidationPipe } from "nestjs-zod";
import { AddressesModule } from "./addresses/addresses.module";
import { BetterAuthModule } from "./auth/auth";
import { CartModule } from "./cart/cart.module";
import { CategoriesModule } from "./categories/categories.module";
import { PrismaExceptionFilter } from "./common/prisma-exception.filter";
import { Env, validateEnv } from "./config/env";
import { DashboardModule } from "./dashboard/dashboard.module";
import { HealthModule } from "./health/health.module";
import { MailModule } from "./mail/mail.module";
import { OrdersModule } from "./orders/orders.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProductsModule } from "./products/products.module";
import { ReviewsModule } from "./reviews/reviews.module";
import { ScansModule } from "./scans/scans.module";
import { SellersModule } from "./sellers/sellers.module";
import { SiteModule } from "./site/site.module";
import { StorageModule } from "./storage/storage.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // The repo-root .env is the shared one; an apps/api/.env can override it.
      envFilePath: [".env", "../../.env"],
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          level: config.get("LOG_LEVEL", { infer: true }),
          transport:
            config.get("NODE_ENV", { infer: true }) === "development"
              ? { target: "pino-pretty", options: { singleLine: true } }
              : undefined,
          autoLogging: { ignore: (req) => req.url === "/api/health" },
          redact: ["req.headers.cookie", 'res.headers["set-cookie"]'],
        },
      }),
    }),
    PrismaModule,
    MailModule,
    StorageModule,
    SiteModule,
    BetterAuthModule,
    HealthModule,
    CategoriesModule,
    ProductsModule,
    SellersModule,
    AddressesModule,
    CartModule,
    OrdersModule,
    ReviewsModule,
    ScansModule,
    DashboardModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
