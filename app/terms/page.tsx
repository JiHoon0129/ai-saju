import type { Metadata } from "next";
import Link from "next/link";
import { LandingHeader, LandingFooter } from "@/components/SeoLanding";
import { BUSINESS_INFO, BUSINESS_NAME_LINE } from "@/lib/business-info";

export const metadata: Metadata = {
  title: "이용약관",
  description:
    "다온 사주 서비스 이용약관. 서비스의 성격, 회원가입·계정, 유료 서비스·결제, 환불, 이용 제한, 책임의 한계를 안내합니다.",
  alternates: { canonical: "/terms" },
};

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: "제1조 목적",
    body: [
      "본 약관은 다온 사주(이하 '서비스')의 이용과 관련하여 서비스 운영자와 이용자 간의 기본적인 권리·의무 및 책임 사항을 정하는 것을 목적으로 합니다.",
    ],
  },
  {
    title: "제2조 서비스의 성격",
    body: [
      "서비스는 생년월일·태어난 시간·성별을 바탕으로 사주 원국과 오행을 계산하고, AI가 전통 사주 해석을 참고하여 이해하기 쉬운 말로 풀이한 콘텐츠를 제공합니다.",
      "서비스의 결과는 오락 및 참고 목적의 정보 콘텐츠이며, 특정 미래를 보장하거나 확정적으로 예측하지 않습니다.",
      "서비스의 결과는 의료, 법률, 회계, 투자, 도박 등 전문적인 조언이 아니므로, 건강·법률·재무·투자 등 중요한 의사결정의 근거로 사용할 수 없습니다.",
    ],
  },
  {
    title: "제3조 회원가입 및 계정",
    body: [
      "무료 사주 맛보기는 회원가입 없이 이용할 수 있습니다. 다만 유료 사주 리포트 주문·마이페이지 등 일부 기능은 회원 로그인 후 이용할 수 있습니다.",
      "회원가입 시 이메일, 비밀번호, 이름, 연락처(선택)를 입력하며, 이용자는 이용약관·개인정보 수집·이용·만 14세 이상 확인에 동의해야 합니다. 이벤트·마케팅 정보 수신 동의는 선택 사항입니다.",
      "비밀번호는 scrypt와 개별 랜덤 salt로 해시하여 저장하며 평문으로 보관하지 않습니다. 계정 정보 관리 책임은 이용자에게 있으며, 제3자에게 양도·대여할 수 없습니다.",
    ],
  },
  {
    title: "제4조 유료 서비스 및 결제",
    body: [
      "유료 서비스는 계좌이체(무통장입금)로 주문을 접수하며, 상품의 내용과 가격은 주문 화면에 표시됩니다.",
      "입금이 확인된 후 사주 원국을 기점으로 리포트를 제작·검증하여 이메일로 발송하거나 마이페이지·주문조회에서 PDF로 제공합니다.",
      "리포트 PDF 다운로드 기한은 발급·발송 완료 시각을 기준으로 90일이며, 마이페이지·주문조회에서 다운로드 가능 기한을 확인할 수 있습니다. 기한이 지난 경우 고객 문의를 통해 재발급을 요청할 수 있고, 운영자는 필요 시 다운로드 기한을 연장(90일 단위)할 수 있습니다.",
      "주문 시 입력한 정보가 사실과 다르거나 입금자명·주문번호가 일치하지 않는 경우 입금 확인이 지연될 수 있습니다.",
    ],
  },
  {
    title: "제5조 청약철회 및 환불",
    body: [
      "입금 전에는 언제든 주문을 취소할 수 있습니다. 입금 후 분석이 시작되기 전까지는 환불이 가능하며, 분석이 시작된 이후에는 디지털 콘텐츠 제공이 개시된 것으로 보아 환불이 제한될 수 있습니다.",
      "환불의 세부 기준은 환불정책 페이지를 따릅니다.",
    ],
  },
  {
    title: "제6조 이용 제한 및 계정 정지",
    body: [
      "운영자는 다음 각 호에 해당하는 경우 사전 통지 후(긴급한 경우 사후 통지) 회원의 서비스 이용을 제한하거나 계정을 영구 정지할 수 있습니다: 타인의 정보 도용, 허위 정보 입력, 스팸·광고·불법 정보 게시, 서비스 운영 방해, 반복적인 악성 문의·환불 요청, 관련 법령 또는 본 약관 위반.",
      "계정이 정지된 경우 즉시 로그인 세션이 종료되며, 동일한 이메일로 재가입할 수 없습니다. 이의가 있는 경우 고객 문의를 통해 소명할 수 있습니다.",
    ],
  },
  {
    title: "제7조 책임의 한계",
    body: [
      "서비스는 천재지변, 통신 장애, 외부 서비스(AI·호스팅·저장소) 장애 등 운영자의 합리적인 통제를 벗어난 사유로 발생한 손해에 대해 책임을 지지 않습니다.",
      "이용자가 입력한 정보의 오류로 인한 분석 결과의 차이는 이용자 책임으로 합니다.",
    ],
  },
  {
    title: "제8조 약관의 변경 및 문의",
    body: [
      "운영자는 필요 시 본 약관을 변경할 수 있으며, 변경 사항은 서비스 내 공지합니다.",
      "본 약관에 대한 문의는 고객 문의 페이지를 이용해 주세요.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#070b13] text-white">
      <LandingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">TERMS</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">이용약관</h1>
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
          <Link href="/privacy" className="hover:text-[#d8b46a]">
            개인정보 처리방침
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
