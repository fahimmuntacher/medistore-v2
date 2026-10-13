import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { SwaggerModule } from "@nestjs/swagger";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { Env } from "./config/env";
import { appOptions, buildOpenApiDocument, configureApp } from "./setup";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { ...appOptions, bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  SwaggerModule.setup("api/docs", app, buildOpenApiDocument(app));

  const port = app.get(ConfigService<Env, true>).get("API_PORT", { infer: true });
  await app.listen(port);
}

void bootstrap();
