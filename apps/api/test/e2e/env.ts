import { inject } from "vitest";

// Runs before each e2e file is imported: AppModule validates the env at import time,
// so DATABASE_URL must already point at the Testcontainers database.
process.env.DATABASE_URL = inject("databaseUrl");
