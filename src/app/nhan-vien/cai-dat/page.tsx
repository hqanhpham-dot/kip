"use client";
import { useEffect, useState } from "react";
import { useDemoSession } from "@/lib/demo-session";
import { Button, ErrorBox, Loading, inputCls } from "@/components/ui";
import { StaffShell } from "@/components/staff-shell";
import { THRESHOLD_LABEL, type ThresholdKind } from "@/lib/staff";
import { ROLE_CAN, ROLE_LABEL, useStaffMe, type Role } from "@/lib/staff-role";
import { formatDateTime } from "@/lib/format";

interface Th { kind: ThresholdKind; hours: number; updated_at: string }

export default function CaiDat() {
  const { session, error } = useDemoSession();
  const [refresh, setRefresh] = useState(0);
  const { me, members } = useStaffMe(refresh);
  const [rows, setRows] = useState<Th[] | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!session) return;
    session.sb.from("wait_thresholds").select("kind, hours, updated_at").then(({ data }) => {
      const list = (data as Th[]) ?? [];
      setRows(list);
      setEdit(Object.fromEntries(list.map((r) => [r.kind, String(r.hours)])));
    });
  }, [session, refresh]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!session || !rows || !me) return <StaffShell><Loading /></StaffShell>;
  const canSet = me.role === "lead" || me.role === "admin";
  const canRoles = me.role === "admin";

  async function save() {
    if (!session) return;
    setMsg(null);
    for (const k of Object.keys(THRESHOLD_LABEL) as ThresholdKind[]) {
      const v = (edit[k] ?? "").trim();
      const n = v === "" ? null : Number(v);
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 720)) { setMsg({ ok: false, text: `${THRESHOLD_LABEL[k]}: nhập số giờ từ 1 đến 720, hoặc để trống để bỏ ngưỡng.` }); return; }
      const cur = rows?.find((r) => r.kind === k)?.hours ?? null;
      if (n === cur) continue;
      const { error: e } = await session.sb.rpc("set_wait_threshold", { p_kind: k, p_hours: n });
      if (e) { setMsg({ ok: false, text: e.message.includes("forbidden") ? "Vai của bạn không được đổi ngưỡng." : `Chưa lưu được: ${e.message}` }); return; }
    }
    setMsg({ ok: true, text: "Đã lưu ngưỡng." });
    setRefresh((r) => r + 1);
  }

  async function setRole(userId: string, role: Role) {
    if (!session) return;
    setMsg(null);
    const { error: e } = await session.sb.rpc("set_member_role", { p_user: userId, p_role: role });
    if (e) { setMsg({ ok: false, text: e.message.includes("last_admin") ? "Ngân hàng cần ít nhất một quản trị." : e.message.includes("forbidden") ? "Chỉ quản trị đổi được vai." : `Chưa lưu được: ${e.message}` }); return; }
    if (userId === session.userId) { window.location.reload(); return; }
    setRefresh((r) => r + 1);
  }

  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">Ngưỡng chờ và thành viên</h1>

      <section className="mt-6 max-w-2xl">
        <h2 className="font-semibold">Ngưỡng chờ nội bộ</h2>
        <p className="mt-1 text-sm text-ink-muted">Do ngân hàng tự đặt để nhắc việc trong nhóm. Tính bằng giờ đồng hồ từ lần cập nhật gần nhất, chưa trừ giờ nghỉ. Đây không phải hạn theo quy định, và không phải mốc T+1, T+3.</p>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Hồ sơ đang</th><th className="py-2 pr-3">Báo khi quá</th><th className="py-2">Cập nhật</th></tr></thead>
          <tbody>
            {(Object.keys(THRESHOLD_LABEL) as ThresholdKind[]).map((k) => {
              const r = rows.find((x) => x.kind === k);
              return (
                <tr key={k} className="border-b border-line">
                  <th className="py-2 pr-3 font-medium"><label htmlFor={`th-${k}`}>{THRESHOLD_LABEL[k]}</label></th>
                  <td className="py-2 pr-3">
                    {canSet ? (
                      <span className="inline-flex items-center gap-2">
                        <input id={`th-${k}`} inputMode="numeric" className={`${inputCls()} w-24 tabular-nums`} value={edit[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value.replace(/\D/g, "") })} placeholder="—" />
                        giờ
                      </span>
                    ) : <span className="tabular-nums">{r ? `${r.hours} giờ` : "Chưa đặt"}</span>}
                  </td>
                  <td className="py-2 text-ink-muted tabular-nums">{r ? formatDateTime(r.updated_at) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {canSet ? <Button className="mt-4" onClick={save}>Lưu ngưỡng</Button> : <p className="mt-3 text-sm text-ink-muted">Chỉ trưởng nhóm hoặc quản trị đổi được ngưỡng.</p>}
      </section>

      <section className="mt-10 max-w-2xl">
        <h2 className="font-semibold">Thành viên</h2>
        <p className="mt-1 text-sm text-ink-muted">Bản demo chỉ có một thành viên là bạn. Ở ngân hàng thật, quản trị thêm người và đặt vai cho từng người.</p>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Tên</th><th className="py-2 pr-3">Vai</th><th className="py-2">Được làm</th></tr></thead>
          <tbody>{members.map((m) => (
            <tr key={m.user_id} className="border-b border-line align-top">
              <td className="py-2 pr-3 font-medium">{m.display_name}{m.user_id === session.userId ? " (bạn)" : ""}</td>
              <td className="py-2 pr-3">
                {canRoles ? (
                  <>
                    <label htmlFor={`role-${m.user_id}`} className="sr-only">Vai của {m.display_name}</label>
                    <select id={`role-${m.user_id}`} value={m.role} onChange={(e) => setRole(m.user_id, e.target.value as Role)} className="min-h-11 rounded-[6px] bg-surface px-2 ring-1 ring-line-strong">
                      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  </>
                ) : ROLE_LABEL[m.role]}
              </td>
              <td className="py-2 text-ink-muted">{ROLE_CAN[m.role]}</td>
            </tr>
          ))}</tbody>
        </table>
        {!canRoles && <p className="mt-3 text-sm text-ink-muted">Chỉ quản trị đổi được vai.</p>}
      </section>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-4 text-sm font-medium ${msg.ok ? "text-primary-ink" : "text-danger-ink"}`}>{msg.text}</p>}
    </StaffShell>
  );
}
