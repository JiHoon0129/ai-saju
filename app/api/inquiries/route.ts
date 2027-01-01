import { NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequestsResponse } from "@/lib/rate-limit";
import { listOrders } from "@/lib/orders";
import {
  countInquiries,
  createInquiry,
  getInquiry,
  listInquiries,
  toPublicInquiryDetail,
  toPublicInquiryListItem,
  verifyInquiryPassword,
} from "@/lib/inquiries";
import { INQUIRY_TYPE_LABELS, isInquiryType } from "@/lib/inquiry-types";
import { bannedResponse, resolveMemberFromRequest } from "@/lib/member-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE_HEADERS });
}

/**
 * GET /api/inquiries
 * 공개 문의 목록 (최소 정보만: 마스킹 이름·유형·상태·작성일, 비밀글은 제목 미노출)
 */
export async function GET() {
  try {
    const inquiries = await listInquiries();
    const counts = countInquiries(inquiries);

    return NextResponse.json(
      {
        ok: true,
        inquiries: inquiries.map(toPublicInquiryListItem),
        counts,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("inquiries list error", error);
    return NextResponse.json(
      { error: "문의 목록을 불러오지 못했습니다." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * POST /api/inquiries
 * - 기본(mode 없음 또는 mode=create): 새 문의 접수
 * - mode=view: 조회 비밀번호(또는 주문번호+이메일) 확인 후 문의 원문과 관리자 답변 반환
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError("요청 형식이 올바르지 않습니다.");
  }

  const mode = text((body as Record<string, unknown>).mode);

  if (mode === "view") {
    return handleView(request, body as Record<string, unknown>, ip);
  }

  return handleCreate(request, body as Record<string, unknown>, ip);
}

async function handleCreate(request: Request, body: Record<string, unknown>, ip: string) {
  const limit = rateLimit(`inquiry-create:${ip}`, 5, 10 * 60 * 1000);
  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "문의 접수가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  // honeypot: 사람은 비워 두는 필드. 값이 있으면 스팸으로 보고 조용히 거절합니다.
  if (text(body.website) || text(body.company)) {
    return jsonError("요청을 처리할 수 없습니다.");
  }

  const authorName = text(body.authorName);
  if (!authorName) return jsonError("작성자 이름을 입력해주세요.");
  if (Array.from(authorName).length > 30) return jsonError("이름은 30자 이내로 입력해주세요.");

  const contact = text(body.contact);
  const email = text(body.email);

  if (!contact && !email) {
    return jsonError("연락처 또는 이메일 중 하나 이상을 입력해주세요.");
  }
  if (contact.length > 80) return jsonError("연락처가 너무 깁니다.");
  if (email && email.length > 120) return jsonError("이메일이 너무 깁니다.");
  if (email && !isValidEmail(email)) return jsonError("이메일 형식을 확인해주세요.");

  const typeRaw = body.type;
  if (!isInquiryType(typeRaw)) {
    return jsonError("문의 유형을 선택해주세요.");
  }

  const title = text(body.title);
  if (title.length < 2) return jsonError("제목을 2자 이상 입력해주세요.");
  if (title.length > 120) return jsonError("제목은 120자 이내로 입력해주세요.");

  const content = text(body.content);
  if (content.length < 5) return jsonError("문의 내용을 5자 이상 입력해주세요.");
  if (content.length > 2000) return jsonError("문의 내용은 2000자 이내로 입력해주세요.");

  const orderNumber = text(body.orderNumber).toUpperCase();
  if (orderNumber.length > 40) return jsonError("주문번호가 너무 깁니다.");
  if (orderNumber && !/^[A-Z0-9-]+$/.test(orderNumber)) {
    return jsonError("주문번호 형식을 확인해주세요.");
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 4) return jsonError("조회 비밀번호를 4자 이상 입력해주세요.");
  if (password.length > 60) return jsonError("조회 비밀번호는 60자 이내로 입력해주세요.");

  const isPublic = body.isPublic === true;

  // 로그인 회원이 남긴 문의는 마이페이지 문의 내역과 연결합니다.
  let userId: string | undefined;
  try {
    const resolution = await resolveMemberFromRequest(request);
    if (resolution.status === "banned") return bannedResponse();
    if (resolution.status === "ok") userId = resolution.member.id;
  } catch (error) {
    console.error("inquiry member lookup error", error);
  }

  try {
    const saved = await createInquiry({
      type: typeRaw,
      title,
      content,
      authorName,
      contact,
      email,
      orderNumber,
      isPublic,
      password,
      userId,
    });

    if (!saved) {
      return NextResponse.json(
        { error: "문의 저장에 실패했습니다. 잠시 후 다시 시도해 주세요." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    console.log(
      "[inquiry] 접수",
      JSON.stringify({ id: saved.id, type: saved.type, isPublic: saved.isPublic })
    );

    return NextResponse.json(
      {
        ok: true,
        inquiry: {
          id: saved.id,
          typeLabel: INQUIRY_TYPE_LABELS[saved.type],
          createdAt: saved.createdAt,
        },
        message:
          "문의가 접수되었습니다. 답변이 등록되면 아래 '내 문의 확인'에서 조회 비밀번호로 확인할 수 있습니다.",
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("inquiry create error", error);
    return NextResponse.json(
      { error: "문의 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

async function findByOrderNumberAndEmail(
  inquiryOrderNumber: string,
  inputOrderNumber: string,
  inputEmail: string,
  storedEmail: string
): Promise<boolean> {
  const stored = (inquiryOrderNumber || "").trim().toUpperCase();
  const input = (inputOrderNumber || "").trim().toUpperCase();
  const email = (inputEmail || "").trim().toLowerCase();

  if (!stored || !input || !email) return false;
  if (stored !== input) return false;

  try {
    const orders = await listOrders();
    const order = orders.find(
      (item) => (item.orderNumber || "").trim().toUpperCase() === stored
    );

    if (order?.email && order.email.trim().toLowerCase() === email) {
      return true;
    }
  } catch (error) {
    console.error("inquiry order verify lookup error", error);
  }

  // 주문 기록을 찾지 못한 경우에도 문의에 저장된 이메일과 일치하면 통과시킵니다.
  return (storedEmail || "").trim().toLowerCase() === email;
}

async function handleView(request: Request, body: Record<string, unknown>, ip: string) {
  void request;

  const limit = rateLimit(`inquiry-view:${ip}`, 20, 10 * 60 * 1000);
  if (!limit.allowed) {
    return tooManyRequestsResponse(
      limit.retryAfterSeconds,
      "조회 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
    );
  }

  const id = text(body.id);
  if (!id) return jsonError("문의 번호가 필요합니다.");

  const inquiry = await getInquiry(id);
  if (!inquiry) {
    return NextResponse.json(
      { error: "해당 문의를 찾을 수 없습니다." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const password = typeof body.password === "string" ? body.password : "";
  const orderNumber = text(body.orderNumber);
  const email = text(body.email);

  let verified = false;

  if (password) {
    verified = verifyInquiryPassword(password, inquiry.passwordHash);
  } else if (orderNumber && email) {
    verified = await findByOrderNumberAndEmail(
      inquiry.orderNumber,
      orderNumber,
      email,
      inquiry.email || inquiry.contact
    );
  } else {
    return jsonError("조회 비밀번호를 입력하거나 주문번호와 이메일을 함께 입력해주세요.");
  }

  if (!verified) {
    return NextResponse.json(
      { error: "본인 확인에 실패했습니다. 비밀번호 또는 주문번호·이메일을 확인해 주세요." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, inquiry: toPublicInquiryDetail(inquiry) },
    { headers: NO_STORE_HEADERS }
  );
}
