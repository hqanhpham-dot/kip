/**
 * Xoá dữ liệu demo 30 ngày sau lần hoạt động cuối của người xem ẩn danh.
 * Thứ tự: xoá tệp trong Storage trước (qua Storage API), rồi mới xoá dữ liệu trong DB.
 * Nếu xoá tệp của một người lỗi, bỏ qua người đó và để lần chạy sau thử lại,
 * để không còn tệp mồ côi không ai trỏ tới.
 */
export const RETENTION_DAYS = 30;

type Res<T> = { data: T | null; error: { message: string } | null };
export interface PurgeClient {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<Res<unknown>>;
  storage: {
    from(bucket: string): {
      list(prefix: string, opts?: { limit?: number; offset?: number }): PromiseLike<Res<{ name: string }[]>>;
      remove(paths: string[]): PromiseLike<Res<unknown>>;
    };
  };
}

export type PurgeReport = { candidates: number; purged: number; files: number; failed: number };

async function folderFiles(sb: PurgeClient, caseId: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await sb.storage.from("evidence").list(caseId, { limit: 100, offset });
    if (error) throw new Error(error.message);
    const page = data ?? [];
    out.push(...page.map((f) => `${caseId}/${f.name}`));
    if (page.length < 100) return out;
  }
}

export async function purgeDemoData(sb: PurgeClient, days = RETENTION_DAYS): Promise<PurgeReport> {
  const cand = await sb.rpc("demo_purge_candidates", { p_days: days });
  if (cand.error) throw new Error(cand.error.message);
  const users = ((cand.data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  const report: PurgeReport = { candidates: users.length, purged: 0, files: 0, failed: 0 };

  for (const user of users) {
    try {
      const ids = await sb.rpc("demo_purge_case_ids", { p_users: [user] });
      if (ids.error) throw new Error(ids.error.message);
      const caseIds = (ids.data ?? []) as string[];
      const files = (await Promise.all(caseIds.map((c) => folderFiles(sb, c)))).flat();
      for (let i = 0; i < files.length; i += 100) {
        const r = await sb.storage.from("evidence").remove(files.slice(i, i + 100));
        if (r.error) throw new Error(r.error.message);
      }
      const done = await sb.rpc("demo_purge", { p_users: [user], p_days: days });
      if (done.error) throw new Error(done.error.message);
      report.files += files.length;
      report.purged += Number(done.data ?? 0);
    } catch {
      report.failed += 1;
    }
  }
  return report;
}
