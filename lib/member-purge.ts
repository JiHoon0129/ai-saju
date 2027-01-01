import "server-only";

import { withdrawMember, type Member } from "@/lib/members";
import { listOrders, updateOrder } from "@/lib/orders";
import { listInquiries, updateInquiry } from "@/lib/inquiries";

/**
 * 회원 탈퇴·개인정보 파기 공용 처리.
 * - 회원 문서: 이름·연락처·이메일·비밀번호 해시 익명화/삭제, 세션 버전 증가
 * - 주문: 법적·회계 보존이 필요한 주문번호·상품·금액·상태·일시는 남기고
 *         개인정보(이름·연락처·이메일·사주 입력값·리포트 본문·메모)는 삭제
 * - 문의: 작성자 이름·연락처·이메일 익명화
 */
export async function purgeMember(memberId: string): Promise<Member | null> {
  const withdrawn = await withdrawMember(memberId);
  if (!withdrawn) return null;

  const orders = await listOrders();
  for (const order of orders.filter((item) => item.userId === memberId)) {
    await updateOrder(order.orderNumber, {
      customerName: "탈퇴회원",
      depositorName: "",
      contact: "",
      email: "",
      note: "",
      birthDate: "",
      birthTime: "",
      gender: "",
      partner: null,
      analysis: undefined,
      analysisGeneratedAt: undefined,
    });
  }

  const inquiries = await listInquiries();
  for (const inquiry of inquiries.filter((item) => item.userId === memberId)) {
    await updateInquiry(inquiry.id, {
      authorName: "탈퇴회원",
      contact: "",
      email: "",
    });
  }

  return withdrawn;
}
