import { createPrismaAdapter, PrismaClient } from "@medistore/db";
import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Env } from "../config/env";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    // The pg adapter connects lazily on the first query, so booting the app
    // (e.g. to emit the OpenAPI document) never needs a database.
    super({ adapter: createPrismaAdapter(config.get("DATABASE_URL", { infer: true })) });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
