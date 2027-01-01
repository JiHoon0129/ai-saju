import { NextResponse } from "next/server";
import { guardAdminRequest } from "@/lib/admin-auth";
import { listMembers } from "@/lib/members";
import { toMemberPublic } from "@/lib/member-types";
import { listOrders } from "@/lib/orders";
import { listInquiries } from "@/lib/inquiries";
import { getStoreBackend } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

/**
 * GET /api/admin/members
 * 관리자 전용 회원 목록 (이름·이메일·연락처·가입일·주문 수·문의 수)
 * 비밀번호 해시는 절대 내려주지 않습니다.
 */
export async function GET(request: Request) {
  const guard = guardAdminRequest(request);
  if (guard) return guard;

  try {
    const [members, orders, inquiries] = await Promise.all([
      listMembers(),
      listOrders(),
      listInquiries(),
    ]);

    const orderCounts = new Map<string, number>();
    for (const order of orders) {
      if (order.userId) {
        orderCounts.set(order.userId, (orderCounts.get(order.userId) ?? 0) + 1);
      }
    }

    const inquiryCounts = new Map<string, number>();
    for (const inquiry of inquiries) {
      if (inquiry.userId) {
        inquiryCounts.set(inquiry.userId, (inquiryCounts.get(inquiry.userId) ?? 0) + 1);
      }
    }

    const list = members.map((member) => ({
      ...toMemberPublic(member),
      orderCount: orderCounts.get(member.id) ?? 0,
      inquiryCount: inquiryCounts.get(member.id) ?? 0,
    }));

    return NextResponse.json(
      {
        ok: true,
        members: list,
        counts: {
          total: list.length,
          withOrders: list.filter((item) => item.orderCount > 0).length,
        },
        storage: getStoreBackend(),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("admin members list error", error);
    return NextResponse.json(
      { error: "회원 목록을 불러오지 못했습니다." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
