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
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 720)) { setMsg({ ok: false, text: `${THRESHOLD_LABEL[k]}: enter 1 to 720 hours, or leave it empty to remove the threshold.` }); return; }
      const cur = rows?.find((r) => r.kind === k)?.hours ?? null;
      if (n === cur) continue;
      const { error: e } = await session.sb.rpc("set_wait_threshold", { p_kind: k, p_hours: n });
      if (e) { setMsg({ ok: false, text: e.message.includes("forbidden") ? "Your role cannot change thresholds." : `Could not save: ${e.message}` }); return; }
    }
    setMsg({ ok: true, text: "Thresholds saved." });
    setRefresh((r) => r + 1);
  }

  async function setRole(userId: string, role: Role) {
    if (!session) return;
    setMsg(null);
    const { error: e } = await session.sb.rpc("set_member_role", { p_user: userId, p_role: role });
    if (e) { setMsg({ ok: false, text: e.message.includes("last_admin") ? "The bank needs at least one admin." : e.message.includes("forbidden") ? "Only admins can change roles." : `Could not save: ${e.message}` }); return; }
    if (userId === session.userId) { window.location.reload(); return; }
    setRefresh((r) => r + 1);
  }

  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">Wait thresholds and team</h1>

      <section className="mt-6 max-w-2xl">
        <h2 className="font-semibold">Internal wait thresholds</h2>
        <p className="mt-1 text-sm text-ink-muted">Set by the bank to prompt the team. Counted in clock hours since the last update, without excluding off-hours. These are not regulatory deadlines and not the T+1 or T+3 dates.</p>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Case is</th><th className="py-2 pr-3">Flag after</th><th className="py-2">Update</th></tr></thead>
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
                        hours
                      </span>
                    ) : <span className="tabular-nums">{r ? `${r.hours} h` : "Not set"}</span>}
                  </td>
                  <td className="py-2 text-ink-muted tabular-nums">{r ? formatDateTime(r.updated_at) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {canSet ? <Button className="mt-4" onClick={save}>Save thresholds</Button> : <p className="mt-3 text-sm text-ink-muted">Only a team lead or admin can change thresholds.</p>}
      </section>

      <section className="mt-10 max-w-2xl">
        <h2 className="font-semibold">Team</h2>
        <p className="mt-1 text-sm text-ink-muted">The demo has one member: you. At a real bank, an admin adds people and sets each person’s role.</p>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Role</th><th className="py-2">Can do</th></tr></thead>
          <tbody>{members.map((m) => (
            <tr key={m.user_id} className="border-b border-line align-top">
              <td className="py-2 pr-3 font-medium">{m.display_name}{m.user_id === session.userId ? " (you)" : ""}</td>
              <td className="py-2 pr-3">
                {canRoles ? (
                  <>
                    <label htmlFor={`role-${m.user_id}`} className="sr-only">Role of {m.display_name}</label>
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
        {!canRoles && <p className="mt-3 text-sm text-ink-muted">Only admins can change roles.</p>}
      </section>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-4 text-sm font-medium ${msg.ok ? "text-primary-ink" : "text-danger-ink"}`}>{msg.text}</p>}
    </StaffShell>
  );
}
