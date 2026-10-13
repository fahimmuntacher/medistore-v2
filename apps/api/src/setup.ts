import { INestApplication, NestApplicationOptions, VersioningType } from "@nestjs/common";
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from "@nestjs/swagger";
import { cleanupOpenApiDoc } from "nestjs-zod";

/**
 * Options for NestFactory.create / createNestApplication. Better Auth reads the raw
 * request body, so Nest's parser is off; the auth module re-adds it for other routes.
 */
export const appOptions = { bodyParser: false } satisfies NestApplicationOptions;

/** Global app wiring shared by main.ts, the OpenAPI emitter and tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
  app.enableShutdownHooks();
  return app;
}

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle("MediStore API")
    .setDescription(
      "MediStore v2 REST API. Authentication (`/api/auth/*`) is served by Better Auth and is not listed here.",
    )
    .setVersion("1")
    .setOpenAPIVersion("3.1.0")
    .addCookieAuth("medistore.session_token")
    .build();
  return cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));
}
