import { afterAll, beforeAll, expect, it } from "vitest";
import type { Client } from "pg";
import { connect } from "./helpers";
import { TRANSITIONS } from "@/domain/case-state";

let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

it("bảng chuyển trạng thái trong DB khớp src/domain/case-state.ts", async () => {
  const { rows } = await db.query("select id, from_state, to_state, actor, audit_event from public.transition_defs order by id, from_state");
  const fromDb = rows.map((r) => `${r.id}|${r.from_state}|${r.to_state ?? "previous"}|${r.actor}|${r.audit_event}`).sort();
  const fromTs = Object.values(TRANSITIONS).flatMap((d) => d.from.map((f) => `${d.id}|${f}|${d.to}|${d.actor}|${d.auditEvent}`)).sort();
  expect(fromDb).toEqual(fromTs);
});
