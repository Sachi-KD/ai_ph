import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // Not needed by "prisma generate", so a fresh install works without a .env file.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
