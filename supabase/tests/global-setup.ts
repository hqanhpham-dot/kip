import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const ADMIN = process.env.KIP_PG_ADMIN_URL ?? "postgresql://postgres@localhost:54329/postgres";
export const DB_NAME = "kip_rls_test";

export default async function setup() {
  const admin = new Client({ connectionString: ADMIN });
  await admin.connect();
  await admin.query(`drop database if exists ${DB_NAME} with (force)`);
  await admin.query(`create database ${DB_NAME}`);
  await admin.end();

  const url = new URL(ADMIN);
  url.pathname = `/${DB_NAME}`;
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  await db.query(readFileSync(join(__dirname, "supabase-shim.sql"), "utf8"));
  const dir = join(__dirname, "..", "migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !x.includes("storage")).sort()) {
    await db.query(readFileSync(join(dir, f), "utf8"));
  }
  await db.end();
  process.env.KIP_PG_TEST_URL = url.toString();
}
