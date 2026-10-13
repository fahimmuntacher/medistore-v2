import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { appOptions, buildOpenApiDocument, configureApp } from "../src/setup";

async function createApp(queryRaw: () => Promise<unknown>) {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue({ $queryRaw: vi.fn(queryRaw), $disconnect: vi.fn() })
    .compile();
  const app = configureApp(moduleRef.createNestApplication({ ...appOptions, logger: false }));
  await app.init();
  return app;
}

describe("GET /api/health", () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("reports ok when the database answers", async () => {
    app = await createApp(async () => [{ "?column?": 1 }]);
    const res = await request(app.getHttpServer()).get("/api/health").expect(200);
    expect(res.body).toMatchObject({ status: "ok", info: { database: { status: "up" } } });
  });

  it("returns 503 when the database is unreachable", async () => {
    app = await createApp(async () => {
      throw new Error("connection refused");
    });
    const res = await request(app.getHttpServer()).get("/api/health").expect(503);
    expect(res.body).toMatchObject({
      status: "error",
      error: { database: { status: "down", message: "connection refused" } },
    });
  });

  it("is documented in the OpenAPI spec without a version prefix", async () => {
    app = await createApp(async () => []);
    expect(buildOpenApiDocument(app).paths["/api/health"]?.get).toBeDefined();
  });
});
