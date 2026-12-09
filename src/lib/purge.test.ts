import { describe, expect, it } from "vitest";
import { purgeDemoData, type PurgeClient } from "./purge";

function fake(opts: { users: string[]; cases: Record<string, string[]>; files: Record<string, string[]>; failRemoveFor?: string }) {
  const calls: string[] = [];
  const removed: string[] = [];
  const sb: PurgeClient = {
    rpc: async (fn, args) => {
      calls.push(fn);
      if (fn === "demo_purge_candidates") return { data: opts.users.map((user_id) => ({ user_id })), error: null };
      const u = (args!.p_users as string[])[0];
      if (fn === "demo_purge_case_ids") return { data: opts.cases[u] ?? [], error: null };
      if (fn === "demo_purge") return { data: 1, error: null };
      return { data: null, error: { message: "?" } };
    },
    storage: {
      from: () => ({
        list: async (prefix) => ({ data: (opts.files[prefix] ?? []).map((name) => ({ name })), error: null }),
        remove: async (paths) => {
          if (opts.failRemoveFor && paths.some((p) => p.startsWith(opts.failRemoveFor!))) return { data: null, error: { message: "x" } };
          removed.push(...paths);
          return { data: paths, error: null };
        },
      }),
    },
  };
  return { sb, calls, removed };
}

describe("purgeDemoData", () => {
  it("xoá tệp của từng hồ sơ trước, rồi mới xoá dữ liệu", async () => {
    const f = fake({ users: ["u1"], cases: { u1: ["c1", "c2"] }, files: { c1: ["a.jpg", "b.pdf"] } });
    const r = await purgeDemoData(f.sb);
    expect(f.removed).toEqual(["c1/a.jpg", "c1/b.pdf"]);
    expect(f.calls).toEqual(["demo_purge_candidates", "demo_purge_case_ids", "demo_purge"]);
    expect(r).toEqual({ candidates: 1, purged: 1, files: 2, failed: 0 });
  });

  it("xoá tệp lỗi thì giữ nguyên dữ liệu người đó để lần sau thử lại, người khác vẫn được xoá", async () => {
    const f = fake({ users: ["u1", "u2"], cases: { u1: ["c1"], u2: ["c2"] }, files: { c1: ["a.jpg"], c2: ["b.jpg"] }, failRemoveFor: "c1" });
    const r = await purgeDemoData(f.sb);
    expect(f.calls.filter((c) => c === "demo_purge")).toHaveLength(1);
    expect(r).toEqual({ candidates: 2, purged: 1, files: 1, failed: 1 });
  });
});
