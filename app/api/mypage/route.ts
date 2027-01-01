import { NextResponse } from "next/server";
import { bannedResponse, resolveMemberFromRequest } from "@/lib/member-guard";
import { toMemberPublic } from "@/lib/member-types";
import { listOrders } from "@/lib/orders";
import { ORDER_STATUS_LABELS } from "@/lib/order-types";
import { isReportPublic } from "@/lib/order-lookup";
import { listInquiries } from "@/lib/inquiries";
import { INQUIRY_STATUS_LABELS, INQUIRY_TYPE_LABELS } from "@/lib/inquiry-types";
import { getDownloadStatus } from "@/lib/download-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

/**
 * GET /api/mypage
 * 로그인한 회원 본인에게 귀속된(userId 일치) 주문과 문의 내역만 반환합니다.
 * 비밀번호 해시 등 민감 정보는 절대 포함하지 않습니다.
 */
export async function GET(request: Request) {
  try {
    const resolution = await resolveMemberFromRequest(request);

    if (resolution.status === "banned") {
      return bannedResponse();
    }

    if (resolution.status !== "ok") {
      return NextResponse.json(
        { error: "로그인이 필요합니다.", code: "LOGIN_REQUIRED" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const member = resolution.member;
    const [orders, inquiries] = await Promise.all([listOrders(), listInquiries()]);

    const myOrders = orders
      .filter((order) => order.userId === member.id)
      .map((order) => {
        const reportReady = isReportPublic(order);
        const download = getDownloadStatus(order);
        return {
          orderNumber: order.orderNumber,
          productName: order.productName,
          amount: Number(order.amount) || 0,
          status: order.status,
          statusLabel: ORDER_STATUS_LABELS[order.status] || order.status,
          createdAt: order.createdAt,
          depositConfirmedAt: order.depositConfirmedAt ?? null,
          deliveredAt: order.deliveredAt ?? null,
          reportReady,
          canDownloadPdf: reportReady && !download.expired,
          downloadExpiresAt: download.expiresAt,
          downloadExpired: download.expired,
          downloadDaysRemaining: download.daysRemaining,
        };
      });

    const myInquiries = inquiries
      .filter((inquiry) => inquiry.userId === member.id)
      .map((inquiry) => ({
        id: inquiry.id,
        typeLabel: INQUIRY_TYPE_LABELS[inquiry.type] || inquiry.type,
        title: inquiry.title,
        content: inquiry.content,
        orderNumber: inquiry.orderNumber,
        isPublic: inquiry.isPublic === true,
        status: inquiry.status,
        statusLabel: INQUIRY_STATUS_LABELS[inquiry.status] || inquiry.status,
        answer: inquiry.answer || "",
        answeredAt: inquiry.answeredAt ?? null,
        createdAt: inquiry.createdAt,
      }));

    return NextResponse.json(
      {
        ok: true,
        member: toMemberPublic(member),
        orders: myOrders,
        inquiries: myInquiries,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("mypage load error", error);
    return NextResponse.json(
      { error: "마이페이지 정보를 불러오지 못했습니다." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
