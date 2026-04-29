/**
 * migrate.js — TriQI+ Database Migration Script
 * Runs via: node scripts/migrate.js
 *
 * Uses the Supabase REST API (postgres endpoint) with the service_role key
 * to safely add missing columns to existing tables.
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("❌  SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing in .env");
  process.exit(1);
}

// Supabase exposes a /rest/v1/rpc endpoint for custom functions,
// but for raw DDL we use the postgres REST endpoint via the pg-meta path
// OR we use the Supabase JS client's .rpc() with a helper function.
// The simplest approach that works with just the service-role key is
// hitting the Supabase SQL API (Management API v1).

const projectRef = SUPABASE_URL.replace("https://", "").split(".")[0];
const MGMT_URL = `https://api.supabase.com/v1/projects/${projectRef}/database/query`;

const migrations = [
  {
    name: "Add delivery_date to client_post",
    sql: `ALTER TABLE public.client_post ADD COLUMN IF NOT EXISTS delivery_date date;`,
  },
  {
    name: "Add status to users",
    sql: `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status text DEFAULT 'disponible';`,
  },
  {
    name: "Add image to users",
    sql: `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS image text;`,
  },
  {
    name: "Create client_post table if missing",
    sql: `
CREATE TABLE IF NOT EXISTS public.client_post (
  id bigserial PRIMARY KEY,
  "user" bigint REFERENCES public.users(id) ON DELETE SET NULL,
  image text,
  description text,
  weight numeric,
  volume numeric,
  origin_wilaya varchar(120) NOT NULL,
  destination varchar(120) NOT NULL,
  phone varchar(30),
  delivery_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);`,
  },
  {
    name: "Create shipper_post table if missing",
    sql: `
CREATE TABLE IF NOT EXISTS public.shipper_post (
  id bigserial PRIMARY KEY,
  "user" bigint REFERENCES public.users(id) ON DELETE SET NULL,
  origin_wilaya varchar(120) NOT NULL,
  destination varchar(120) NOT NULL,
  wilaya_passage varchar(120),
  type varchar(80),
  weight numeric,
  volume numeric,
  phone varchar(30),
  description text,
  image text,
  availability_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);`,
  },
];

async function runMigration(name, sql) {
  const res = await fetch(MGMT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify({ query: sql }),
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    // "already exists" style errors are fine
    const msg = json?.message || json?.error || JSON.stringify(json);
    if (
      msg.includes("already exists") ||
      msg.includes("duplicate column") ||
      msg.includes("IF NOT EXISTS")
    ) {
      console.log(`  ✅ [SKIP] ${name} — already applied.`);
    } else {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error("     Status:", res.status);
      console.error("     Error:", msg);
    }
  } else {
    console.log(`  ✅ [OK]   ${name}`);
  }
}

(async () => {
  console.log("\n🚀 Running TriQI+ database migrations...\n");

  for (const { name, sql } of migrations) {
    await runMigration(name, sql.trim());
  }

  console.log("\n🎉 Migration complete!\n");
})();
