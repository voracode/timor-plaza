import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Fallback keeps `prisma generate` working in CI/Docker builds where no
    // database is reachable (generate never connects).
    url:
      process.env.DATABASE_URL ??
      "postgresql://timorplaza:timorplaza_dev@localhost:5439/timorplaza?schema=public",
  },
});
