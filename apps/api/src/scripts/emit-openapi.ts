import { writeFileSync } from "node:fs";
import path from "node:path";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { appOptions, buildOpenApiDocument, configureApp } from "../setup";

// Writes the OpenAPI document that packages/api-client generates its types from.
async function emit() {
  const app = configureApp(await NestFactory.create(AppModule, { ...appOptions, logger: false }));
  const document = buildOpenApiDocument(app);
  const target = path.resolve(__dirname, "../../../../packages/api-client/openapi.json");
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
  console.log(`OpenAPI document written to ${target}`);
}

void emit();
