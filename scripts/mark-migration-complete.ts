import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { config } from "dotenv";

// Load environment variables
config({ path: ".env.local" });

async function main() {
  const connectionString = process.env.DATABASE_URL!;
  const client = postgres(connectionString, { max: 1 });
  const db = drizzle(client);

  console.log("Marking first migration as complete...");

  // Mark the first migration as already applied
  await db.execute(sql`
    INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
    VALUES (
      (SELECT hash FROM (
        SELECT
          encode(digest('0000_loving_nuke.sql', 'sha256'), 'hex') as hash
      ) t),
      FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)
    )
    ON CONFLICT DO NOTHING;
  `);

  console.log("First migration marked as complete!");
  console.log("Now you can run: npm run db:migrate");

  await client.end();
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
