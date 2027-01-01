import type { Metadata } from "next";
import Link from "next/link";
import { LandingHeader, LandingFooter } from "@/components/SeoLanding";
import { BUSINESS_INFO, BUSINESS_NAME_LINE } from "@/lib/business-info";

export const metadata: Metadata = {
  title: "개인정보 처리방침",
  description:
    "다온 사주 개인정보 처리방침. 수집 항목, 이용 목적, 보관 및 파기, 제3자 제공, 이용자 권리와 문의 방법을 안내합니다.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: "1. 수집하는 개인정보 항목",
    body: [
      "회원가입 시: 이메일, 비밀번호(해시 저장), 이름, 연락처(선택), 동의 기록(이용약관·개인정보 수집·이용·만 14세 이상 확인·마케팅 수신 동의 여부와 시각·버전)",
      "유료 주문 시: 주문자 이름·생년월일·태어난 시간·성별·연락처·이메일·입금자명·요청 메모, 궁합 상품의 경우 상대방 이름·생년월일·태어난 시간·성별, 주문번호·상품·금액·상태",
      "고객 문의 시: 작성자 이름, 연락처 또는 이메일, 주문번호(선택), 문의 유형·제목·내용, 조회 비밀번호(해시 저장)",
      "서비스 이용 과정에서 무료 사주 분석의 일별·누적 이용 건수와 최근 이용 시각을 개인정보와 분리해 집계합니다.",
    ],
  },
  {
    title: "2. 개인정보의 이용 목적",
    body: [
      "사주 원국 계산과 AI 분석·리포트(PDF) 제작 및 이메일 발송",
      "주문·입금 확인, 주문 조회, 고객 문의 응대 및 답변 제공",
      "회원 관리, 부정 이용·스팸 방지, 계정 정지 등 서비스 운영",
      "선택 동의한 경우에 한해 이벤트·새 서비스 등 마케팅 정보 제공",
    ],
  },
  {
    title: "3. 보관 기간 및 파기",
    body: [
      "회원 정보는 회원 탈퇴 시까지 보관하며, 탈퇴 요청 시 이름·연락처·이메일·비밀번호 해시를 익명화하거나 삭제합니다.",
      "주문 통계 등 법령에 따라 보존이 필요한 거래 기록은 개인식을 제거한 형태로 보존하며, 탈퇴 시 주문의 이름·연락처·이메일·사주 입력값·리포트 본문은 익명화·삭제합니다.",
      "문의 기록은 탈퇴 시 작성자 이름·연락처·이메일을 익명화합니다.",
      "전자상거래 등에서의 소비자보호에 관한 법률 등 관계 법령에 따라 계약 또는 청약철회·대금결제 기록은 일정 기간 보존될 수 있습니다.",
    ],
  },
  {
    title: "4. 제3자 제공 및 처리 위탁",
    body: [
      "운영자는 이용자의 개인정보를 제3자에게 판매하거나 제공하지 않습니다. 다만 법령에 따라 수사기관 등이 적법한 절차로 요구하는 경우 예외로 합니다.",
      "서비스 제공을 위해 웹 호스팅(Vercel)과 데이터 저장(Vercel Blob 또는 Upstash Redis), AI 분석(OpenAI), 이메일 발송(SMTP) 등 외부 서비스를 이용하며, 해당 목적에 필요한 범위에서만 정보가 처리됩니다.",
    ],
  },
  {
    title: "5. 비밀번호 및 보안",
    body: [
      "회원 비밀번호와 문의 조회 비밀번호는 Node.js crypto.scrypt와 개별 랜덤 salt로 해시하여 저장하며 평문으로 보관하지 않습니다.",
      "로그인 세션은 서명된 HttpOnly·SameSite=Lax·Secure(운영 환경) 쿠키로 유지되며, 계정이 정지되면 기존 세션도 즉시 무효화됩니다.",
      "공개 화면의 신청 현황에는 이름을 첫 글자 외 마스킹(예: 최**)하여 표시하며 연락처·이메일·생년월일·주문번호 원문은 표시하지 않습니다.",
    ],
  },
  {
    title: "6. 이용자의 권리 및 행사 방법",
    body: [
      "이용자는 언제든지 마이페이지에서 자신의 주문·문의 내역을 확인할 수 있으며, 개인정보의 열람·정정·삭제·처리 정지를 고객 문의를 통해 요청할 수 있습니다.",
      "운영자는 요청을 확인한 뒤 지체 없이 처리하며, 탈퇴·파기 요청 시 위 보관 기간 및 파기 절차에 따라 처리합니다.",
    ],
  },
  {
    title: "7. 개인정보 보호 문의",
    body: [
      "개인정보 처리에 관한 문의는 서비스 내 고객 문의 페이지를 이용해 주세요. 확인 후 성실히 답변드립니다.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <LandingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">PRIVACY</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">개인정보 처리방침</h1>
        <p className="mt-3 text-[15px] text-white/65">시행일: 2027년 1월 1일</p>

        <div className="mt-8 space-y-6">
          {SECTIONS.map((section) => (
            <section key={section.title} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-5">
              <h2 className="text-base font-semibold text-[#ead29a]">{section.title}</h2>
              <div className="mt-2 space-y-2 text-[15px] leading-7 text-white/60">
                {section.body.map((paragraph, index) => (
                  <p key={index} className="break-keep">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 text-[15px] leading-7 text-white/75">
          <p className="font-semibold text-[#e7c982]">{BUSINESS_NAME_LINE}</p>
          <p>
            대표자 {BUSINESS_INFO.representative} · 사업자등록번호 {BUSINESS_INFO.registrationNumber} ·{" "}
            {BUSINESS_INFO.taxType}
          </p>
          <p>사업장 소재지 {BUSINESS_INFO.address}</p>
        </div>

        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[15px] text-white/70">
          <Link href="/terms" className="hover:text-[#d8b46a]">
            이용약관
          </Link>
          <Link href="/refund" className="hover:text-[#d8b46a]">
            환불정책
          </Link>
          <Link href="/support" className="hover:text-[#d8b46a]">
            고객 문의
          </Link>
          <Link href="/" className="hover:text-[#d8b46a]">
            홈으로
          </Link>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
