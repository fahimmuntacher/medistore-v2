import { Test } from "@nestjs/testing";
import { describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module";
import { appOptions, buildOpenApiDocument, configureApp } from "../src/setup";

describe("OpenAPI document", () => {
  it("documents nullable scalars as nullable, not as arrays", async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = configureApp(moduleRef.createNestApplication({ ...appOptions, logger: false }));
    const schemas = buildOpenApiDocument(app).components?.schemas as Record<
      string,
      { properties: Record<string, unknown> }
    >;
    await app.close();

    expect(schemas.ProductDetailDto?.properties.strength).toEqual({
      anyOf: [{ type: "string" }, { type: "null" }],
    });
    expect(schemas.SellerProfileDto?.properties.phone).toEqual({
      anyOf: [{ type: "string" }, { type: "null" }],
    });
  });
});
