import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// Placeholder values so AppModule's env validation passes without a .env file.
const testEnv = {
  NODE_ENV: "test",
  LOG_LEVEL: "fatal",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/medistore",
  WEB_URL: "http://localhost:3100",
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0123",
  S3_ENDPOINT: "http://127.0.0.1:1",
  S3_ACCESS_KEY_ID: "test",
  S3_SECRET_ACCESS_KEY: "test",
  S3_PUBLIC_BUCKET: "test-public",
  S3_PRIVATE_BUCKET: "test-private",
  S3_PUBLIC_URL: "http://cdn.test/test-public",
};

export default defineConfig({
  // Nest relies on emitDecoratorMetadata, which esbuild can't produce; SWC can.
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    env: testEnv,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.spec.ts", "test/*.spec.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "e2e",
          include: ["test/e2e/**/*.e2e.spec.ts"],
          // One Postgres container (Testcontainers) for the whole run; needs Docker.
          globalSetup: ["test/e2e/global-setup.ts"],
          setupFiles: ["test/e2e/env.ts"],
          fileParallelism: false,
          hookTimeout: 120_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
});
