import type { Config } from "drizzle-kit";

export default {
  schema: "./server/db/schema/index.ts",
  out: "./server/db/migrations",
  dialect: "sqlite",
  dbCredentials: {
    url: process.env.SQLITE_PATH || "./server/data/app.db",
  },
} satisfies Config;












