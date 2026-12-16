"use client";
import { useEffect, useState } from "react";
import { getDemoSession } from "@/lib/demo-session";

export type Role = "staff" | "lead" | "admin";
export const ROLE_LABEL: Record<Role, string> = { staff: "Staff", lead: "Team lead", admin: "Admin" };
export const ROLE_LABEL_VI: Record<Role, string> = { staff: "Nhân viên", lead: "Trưởng nhóm", admin: "Quản trị" };
export const ROLE_CAN_VI: Record<Role, string> = {
  staff: "Xử lý vụ việc, nhận vụ việc, nhắn tin cho khách, viết ghi chú nội bộ.",
  lead: "Như nhân viên, thêm giao vụ việc cho người khác và đặt ngưỡng chờ nội bộ.",
  admin: "Như trưởng nhóm, thêm đổi vai trò của thành viên trong nhóm.",
};
export const ROLE_CAN: Record<Role, string> = {
  staff: "Handles cases, picks up cases, messages customers, writes internal notes.",
  lead: "Same as staff, plus assigns cases to others and sets internal wait thresholds.",
  admin: "Same as team lead, plus changes team members' roles.",
};
export interface Member { user_id: string; display_name: string; role: Role }

/** Vai của người đang xem và danh sách thành viên cùng ngân hàng. */
export function useStaffMe(refresh = 0) {
  const [me, setMe] = useState<Member | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const { sb, userId, bankId } = await getDemoSession();
      const { data } = await sb.from("staff_members").select("user_id, display_name, role").eq("bank_id", bankId).order("display_name");
      if (!alive) return;
      const list = (data as Member[]) ?? [];
      setMembers(list);
      setMe(list.find((m) => m.user_id === userId) ?? null);
    })();
    return () => { alive = false; };
  }, [refresh]);
  return { me, members };
}
