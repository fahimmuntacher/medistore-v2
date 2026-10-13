import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// One .env at the repo root is shared by every app and package.
config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
