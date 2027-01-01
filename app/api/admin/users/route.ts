import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import {
  banMember,
  getMember,
  listMembers,
  unbanMember,
} from "@/lib/members";
import { listOrders } from "@/lib/orders";
import { listInquiries } from "@/lib/inquiries";
import { getStoreBackend } from "@/lib/store";
import { appendAudit } from "@/lib/audit";
import { purgeMember } from "@/lib/member-purge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE_HEADERS });
}

type AdminUserView = {
  id: string;
  email: string;
  name: string;
  contact: string;
  createdAt: string;
  banned: boolean;
  banReason: string;
  bannedAt: string | null;
  withdrawnAt: string | null;
  orderCount: number;
  inquiryCount: number;
  consents: {
    termsVersion: string;
    termsAgreedAt: string;
    privacyVersion: string;
    privacyAgreedAt: string;
    age14Version: string;
    age14AgreedAt: string;
    marketingVersion: string;
    marketingAgreed: boolean;
    marketingAgreedAt: string | null;
  };
};

/**
 * GET /api/admin/users?q=&status=all|active|banned
 * 관리자 전용 회원 관리 목록. passwordHash 는 절대 내려주지 않습니다.
 */
export async function GET(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const statusRaw = url.searchParams.get("status") || "all";
    const status = ["all", "active", "banned"].includes(statusRaw) ? statusRaw : "all";

    const [members, orders, inquiries] = await Promise.all([
      listMembers(),
      listOrders(),
      listInquiries(),
    ]);

    const orderCounts = new Map<string, number>();
    for (const order of orders) {
      if (order.userId) orderCounts.set(order.userId, (orderCounts.get(order.userId) ?? 0) + 1);
    }

    const inquiryCounts = new Map<string, number>();
    for (const inquiry of inquiries) {
      if (inquiry.userId) {
        inquiryCounts.set(inquiry.userId, (inquiryCounts.get(inquiry.userId) ?? 0) + 1);
      }
    }

    const all: AdminUserView[] = members.map((member) => ({
      id: member.id,
      email: member.withdrawnAt ? "(탈퇴·익명화)" : member.email,
      name: member.name,
      contact: member.contact,
      createdAt: member.createdAt,
      banned: member.banned,
      banReason: member.banReason || "",
      bannedAt: member.bannedAt || null,
      withdrawnAt: member.withdrawnAt || null,
      orderCount: orderCounts.get(member.id) ?? 0,
      inquiryCount: inquiryCounts.get(member.id) ?? 0,
      consents: {
        termsVersion: member.consents.terms.version,
        termsAgreedAt: member.consents.terms.agreedAt,
        privacyVersion: member.consents.privacy.version,
        privacyAgreedAt: member.consents.privacy.agreedAt,
        age14Version: member.consents.age14.version,
        age14AgreedAt: member.consents.age14.agreedAt,
        marketingVersion: member.consents.marketing.version,
        marketingAgreed: member.consents.marketing.agreed,
        marketingAgreedAt: member.consents.marketing.agreedAt,
      },
    }));

    const filtered = all.filter((user) => {
      if (status === "banned" && !user.banned) return false;
      if (status === "active" && (user.banned || user.withdrawnAt)) return false;
      if (q) {
        const haystack = `${user.email} ${user.name} ${user.id}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return NextResponse.json(
      {
        ok: true,
        users: filtered,
        counts: {
          all: all.length,
          active: all.filter((u) => !u.banned && !u.withdrawnAt).length,
          banned: all.filter((u) => u.banned).length,
        },
        storage: getStoreBackend(),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("admin users list error", error);
    return jsonError("회원 목록을 불러오지 못했습니다.", 500);
  }
}

/**
 * PATCH /api/admin/users
 * body: { id, action: "ban" | "unban" | "withdraw", reason? }
 */
export async function PATCH(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const action = typeof body?.action === "string" ? body.action : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (!id) return jsonError("회원 ID가 필요합니다.");

  const member = await getMember(id);
  if (!member) return jsonError("해당 회원을 찾을 수 없습니다.", 404);

  try {
    if (action === "ban") {
      if (member.withdrawnAt) return jsonError("탈퇴한 회원은 정지할 수 없습니다.");
      if (!reason) return jsonError("정지 사유를 입력해주세요.");
      if (reason.length > 300) return jsonError("정지 사유는 300자 이내로 입력해주세요.");

      const updated = await banMember(id, reason);
      if (!updated) return jsonError("정지 처리에 실패했습니다.", 500);

      await appendAudit({
        action: "member.ban",
        target: `${member.id} (${member.email})`,
        targetType: "member",
        reason,
      });

      return NextResponse.json(
        { ok: true, user: { id: updated.id, banned: true } },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "unban") {
      if (!member.banned) return jsonError("이미 정상 상태인 회원입니다.");
      const updated = await unbanMember(id);
      if (!updated) return jsonError("정지 해제에 실패했습니다.", 500);

      await appendAudit({
        action: "member.unban",
        target: `${member.id} (${member.email})`,
        targetType: "member",
        reason: reason || "관리자 정지 해제",
      });

      return NextResponse.json(
        { ok: true, user: { id: updated.id, banned: false } },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "withdraw") {
      if (member.withdrawnAt) return jsonError("이미 탈퇴 처리된 회원입니다.");
      if (member.banned) {
        return jsonError("정지된 회원은 먼저 정지 해제 후 탈퇴 처리해 주세요.");
      }

      const withdrawn = await purgeMember(id);
      if (!withdrawn) return jsonError("탈퇴 처리에 실패했습니다.", 500);

      await appendAudit({
        action: "member.withdraw",
        target: `${member.id}`,
        targetType: "member",
        reason: reason || "관리자 탈퇴·개인정보 파기 처리",
      });

      return NextResponse.json(
        { ok: true, user: { id: withdrawn.id, withdrawnAt: withdrawn.withdrawnAt } },
        { headers: NO_STORE_HEADERS }
      );
    }

    return jsonError("지원하지 않는 작업입니다.");
  } catch (error) {
    console.error("admin user action error", error);
    return jsonError("회원 관리 작업 중 오류가 발생했습니다.", 500);
  }
}
