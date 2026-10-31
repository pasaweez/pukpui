import { defineConfig } from "prisma/config";

// DATABASE_URL comes from the root .env (the db:* scripts pass --env-file).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL },
});
