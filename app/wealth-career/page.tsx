import Link from "next/link";
import {
  LandingBreadcrumb,
  LandingCta,
  LandingShell,
  FaqSection,
  SectionCard,
  SectionTitle,
} from "@/components/SeoLanding";
import { formatPrice } from "@/lib/admin-products";
import { getSiteConfig } from "@/lib/site-config";
import {
  GUIDE_PAGES,
  buildPriceNote,
  landingJsonLd,
  landingMetadata,
  priceOf,
  priceText,
  type FaqItem,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

const PATH = "/wealth-career" as const;

const TITLE = "2027 재물운·직업운 가이드 — 사주로 보는 돈과 일의 흐름";
const DESCRIPTION =
  "2027 정미년 재물운·직업운 가이드. 사주에서 재성·관성·식상으로 돈과 일을 보는 법, 오행별 재물·직업 포인트, 이직운 체크리스트와 재물·직업운 분석 가격 안내까지 정리했습니다.";

function buildFaqs(products: Array<{ id: string; name: string; price: number }>): FaqItem[] {
  const priceLabel = priceText(priceOf(products, "money-job", 9900));
  return [
    {
      question: "재물운은 사주에서 어떻게 보나요?",
      answer:
        "일간이 극하는 오행인 재성(정재·편재)의 상태와 위치, 재능과 표현을 뜻하는 식상이 재성을 살려 주는지, 일간이 충분히 힘을 가진 신강·신약 중 어디에 가까운지, 관성과의 관계를 함께 살펴봅니다. 한 해의 재물 흐름은 여기에 세운과 월운을 겹쳐 참고합니다.",
    },
    {
      question: `재물·직업운 분석 ${priceLabel}에는 무엇이 포함되나요?`,
      answer:
        "돈을 대하는 기본 성향, 돈을 버는 방식의 강점, 잘 맞는 업무 환경, 직장·업무 상황 예시를 담습니다. 무료 AI 사주 맛보기로 기본 성향을 먼저 확인한 뒤 궁금한 부분만 주문할 수 있습니다.",
    },
    {
      question: "2027년에 이직하기 좋은 달은 언제인가요?",
      answer:
        "이직 시기는 사주만으로 특정 달을 단정할 수 없습니다. 2027 정미년의 절기 월건과 내 사주 원국이 어떻게 맞물리는지 참고하고, 현실의 채용 일정·비상금·준비 정도를 함께 고려하는 것이 안전합니다. 2027년 절기 기준 월별 흐름은 2027 신년운세 가이드에서 확인할 수 있습니다.",
    },
    {
      question: "무료로도 재물운을 볼 수 있나요?",
      answer: `네. 무료 AI 사주 맛보기에서 사주 원국(년·월·일·시), 오행 분포, 핵심 성향 요약을 0원으로 확인할 수 있습니다. 재물과 직업을 주제로 더 깊이 본 결과가 필요하면 재물·직업운 분석 ${priceLabel}을 참고해 주세요.`,
    },
    {
      question: "사주 재물운을 투자나 사업 결정에 참고해도 될까요?",
      answer:
        "사주 재물운은 전통 해석을 참고한 정보로, 투자 수익이나 사업 성패를 보장하지 않습니다. 중요한 재무 결정은 수치와 계약 조건, 전문가의 조언을 우선 기준으로 삼고 참고 자료 정도로만 활용해 주세요.",
    },
  ];
}

const TEN_GODS = [
  {
    name: "재성(財星) · 정재와 편재",
    desc: "일간이 극하는 오행이 재성입니다. 정재는 안정적인 수입·관리·성실함, 편재는 기회·사업·큰 흐름으로 나누어 봅니다.",
  },
  {
    name: "식상(食傷) · 식신과 상관",
    desc: "일간이 생하는 오행으로 재능·표현·기획을 뜻합니다. 식상이 재성을 생하는 구조를 식상생재라 하여 일과 돈의 선순환으로 읽기도 합니다.",
  },
  {
    name: "관성(官星) · 정관과 편관",
    desc: "일간을 극하는 오행으로 직장·직책·책임·평가를 뜻합니다. 직업운과 이직운을 볼 때 함께 살펴보는 자리입니다.",
  },
  {
    name: "인성(印星) · 정인과 편인",
    desc: "일간을 생하는 오행으로 공부·자격·후원·문서를 뜻합니다. 실력을 갖추는 기반이 되고, 재성을 누르기도 합니다.",
  },
  {
    name: "비겁(比劫) · 비견과 겁재",
    desc: "일간과 같은 오행으로 동료·경쟁·자립심을 뜻합니다. 재성을 나눠 갖는 구조여서 지출 관리와 협업의 기준이 중요해집니다.",
  },
];

const ELEMENT_WORK = [
  {
    name: "목(木)",
    strong: "성장·기획·교육·콘텐츠처럼 새로 뻗어 나가는 분야에서 강점",
    money: "아이디어가 많아 지출이 벌어지기 쉬우니 월 예산을 먼저 정해 두기",
  },
  {
    name: "화(火)",
    strong: "영업·마케팅·발표·서비스처럼 사람 앞에서 표현하는 분야에서 강점",
    money: "감정 소비와 충동 지출을 줄이려면 큰 지출은 하루 두고 결정하기",
  },
  {
    name: "토(土)",
    strong: "관리·중재·회계·유통처럼 신뢰와 안정이 중요한 분야에서 강점",
    money: "축적에 강하지만 변화가 늦을 수 있어 저축 자동화와 새 수입원 시도 병행",
  },
  {
    name: "금(金)",
    strong: "기술·품질·법무·재무처럼 정밀함과 원칙이 필요한 분야에서 강점",
    money: "원칙을 지키되 협업에서는 유연하게, 성과는 숫자로 점검하기",
  },
  {
    name: "수(水)",
    strong: "분석·연구·유통·상담처럼 정보를 다루는 분야에서 강점",
    money: "생각이 많아 결정이 늦어지지 않도록 기준을 정하고 기록으로 남기기",
  },
];

const CAREER_CHECKS = [
  ["관성의 상태", "직책·책임·평가를 뜻하는 관성이 과하면 압박과 스트레스로, 부족하면 자유로운 대신 방향을 잡기 어렵다고 봅니다."],
  ["일간의 강약", "내 중심 기운이 충분한지, 대운·세운이 힘을 보태는지 살펴 일의 부담을 어느 정도까지 감당할 수 있는지 참고합니다."],
  ["식상의 재능", "무엇을 표현하고 만들어 내는 데 강점이 있는지, 그 재능이 지금 일과 맞는지 확인합니다."],
  ["재성의 안정", "수입원의 구조와 지출 습관을 보여 줍니다. 편재가 강하면 기회는 많지만 변동성도 함께 읽습니다."],
  ["합·충의 변화 신호", "세운·월운이 내 일주·년주와 합·충을 이루면 이동·전환의 신호로 보기도 합니다. 다만 단정하지 않습니다."],
];

export async function generateMetadata() {
  const config = await getSiteConfig();
  const moneyJobPrice = priceText(priceOf(config.products, "money-job", 9900));
  return landingMetadata({
    path: PATH,
    title: TITLE,
    description: DESCRIPTION.replace("재물·직업운 분석 가격 안내", `재물·직업운 분석 ${moneyJobPrice} 안내`),
    keywords: [
      "2027 재물운",
      "2027 직업운",
      "이직운",
      "사주 재물운",
      "사주 직업운",
      "재물 직업운 분석",
      "정미년 재물운",
    ],
  });
}

export default async function WealthCareerPage() {
  // 가격은 관리자 설정(getSiteConfig)과 동기화합니다.
  const config = await getSiteConfig();
  const products = config.products;
  const moneyJob = products.find((product) => product.id === "money-job");
  const moneyJobPrice = priceOf(products, "money-job", 9900);
  const faqs = buildFaqs(products);
  const jsonLd = landingJsonLd({
    path: PATH,
    name: TITLE,
    description: DESCRIPTION.replace("재물·직업운 분석 가격 안내", `재물·직업운 분석 ${priceText(moneyJobPrice)} 안내`),
    faqs,
  });

  return (
    <LandingShell active={PATH} jsonLd={jsonLd}>
      <LandingBreadcrumb label="재물·직업운 가이드" />

      <header className="text-center sm:text-left">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">WEALTH &amp; CAREER</p>
        <h1 className="mt-3 break-keep text-3xl font-semibold leading-tight tracking-tight text-[#f2d99b] sm:text-4xl">
          2027 재물운·직업운 가이드 — 사주로 보는 돈과 일의 흐름
        </h1>
        <p className="mt-4 break-keep text-[15px] leading-7 text-white/60 sm:text-[15px]">
          재물운은 &ldquo;올해 대박&rdquo;처럼 한 줄로 단정하기 어렵습니다. 사주에서는 내가 돈을
          대하는 결, 돈을 버는 방식, 직장과 책임의 자리, 한 해의 기운이 어떻게 겹치는지를 나누어
          살펴봅니다. 아래 가이드로 2027 정미년의 돈과 일 흐름을 참고해 보세요.
        </p>
      </header>

      <div className="mt-6 space-y-5">
        <SectionCard>
          <SectionTitle eyebrow="POINT 01" title="사주에서 재물운을 보는 다섯 가지">
            <p>
              재물운은 재성 하나만 보지 않습니다. 일간을 중심으로 재성·식상·관성·인성·비겁이 어떻게
              배치되어 있는지 함께 읽습니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-2.5">
            {TEN_GODS.map((item) => (
              <div key={item.name} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <p className="text-[15px] font-semibold text-[#f0d18a]">{item.name}</p>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55">{item.desc}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 02" title="2027 정미년 — 정화와 미토의 재물·직업 키워드">
            <p>
              2027년은 천간 정(丁)화, 지지 미(未)토가 만나는 해입니다. 전통적으로 정화는 주변을
              밝히는 불, 미토는 결실을 저장하는 흙으로 상징됩니다.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#d8b46a]/15 bg-[#08101b]/60 p-4">
              <p className="text-[15px] font-semibold text-[#f0d18a]">정화(丁火) — 드러내는 역량</p>
              <p className="mt-2 break-keep text-[15px] leading-6 text-white/55">
                실력을 보여 주는 자리가 생기기 쉬운 해로 참고됩니다. 포트폴리오·발표·기록처럼 내
                강점을 눈에 보이게 정리해 두면 좋습니다. 여러 곳에 흩어지기보다 한 분야에 집중해
                불빛을 모으는 방식이 잘 맞습니다.
              </p>
            </div>
            <div className="rounded-2xl border border-[#d8b46a]/15 bg-[#08101b]/60 p-4">
              <p className="text-[15px] font-semibold text-[#f0d18a]">미토(未土) — 저장하고 마무리</p>
              <p className="mt-2 break-keep text-[15px] leading-6 text-white/55">
                벌어들인 것을 지키고 정리하는 흐름으로 해석됩니다. 수입·지출을 정산하고, 진행 중인
                계약이나 일을 끝까지 마무리하는 데 초점을 두어 보세요. 화생토의 흐름으로 열정이
                결실로 이어지기 좋은 해로 참고합니다.
              </p>
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
            <p className="text-[15px] font-semibold tracking-[0.14em] text-[#d8b46a]">2027년 재물 체크리스트</p>
            <ul className="mt-3 space-y-2">
              {[
                "고정 지출과 구독 서비스를 점검하고, 통장을 용도별로 정리하기",
                "수입원을 하나 더 만들더라도 준비된 영역부터 작게 시도하기",
                "계약·견적·정산서는 금액과 일정을 글로 확인하기",
                "투자·대출·큰 지출은 충분히 비교하고 감정적 결정을 피하기",
                "세금·사업 정산 자료를 월별로 기록해 두기",
              ].map((item) => (
                <li key={item} className="flex gap-2 break-keep text-[15px] leading-6 text-white/55">
                  <span className="text-[#e7c982]">□</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 03" title="오행별 재물·직업 포인트">
            <p>
              내 사주에서 어떤 오행이 강한지에 따라 일의 강점과 돈 관리의 참고 포인트가 달라집니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-2.5">
            {ELEMENT_WORK.map((row) => (
              <div key={row.name} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <p className="text-[15px] font-semibold text-[#e7c982]">{row.name}</p>
                <p className="mt-2 break-keep text-[15px] leading-6 text-white/55">
                  <span className="font-semibold text-white/75">일의 강점 · </span>
                  {row.strong}
                </p>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55">
                  <span className="font-semibold text-white/75">돈 관리 포인트 · </span>
                  {row.money}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 04" title="직업운·이직운 — 사주에서 함께 보는 다섯 가지">
            <p>
              이직이나 진로 변경을 고민할 때 사주에서는 책임의 자리, 내 에너지, 재능의 방향, 수입의
              구조, 변화의 신호를 함께 살펴봅니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-2.5">
            {CAREER_CHECKS.map(([title, desc], index) => (
              <div key={title} className="flex gap-3 rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#d8b46a]/40 text-[13px] font-semibold text-[#e7c982]">
                  {index + 1}
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-white">{title}</p>
                  <p className="mt-1 break-keep text-[15px] leading-6 text-white/55">{desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-[#d8b46a]/20 bg-[#d8b46a]/[0.05] p-4">
            <p className="break-keep text-[15px] leading-6 text-white/60">
              이직 시기는 사주만으로 단정할 수 없습니다. 사주는 준비의 방향과 주의할 시기를 참고하는
              자료로 보고, 채용 일정·비상금·가족과의 합의 같은 현실 조건을 함께 확인해 결정하는 것이
              안전합니다.
            </p>
          </div>
          <div className="mt-3 text-[15px] text-white/70">
            <Link
              href="/2027-saju"
              className="text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2 hover:text-white"
            >
              2027년 절기 기준 월별 흐름 보기 →
            </Link>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="SERVICE" title={`다온 사주 재물·직업운 분석 — ${priceText(moneyJobPrice)}`}>
            <p>
              돈과 일에 대한 나의 기본 성향과 강점, 잘 맞는 업무 환경을 중심으로 정리해 드립니다.
              아래 포함 항목은 주문 화면의 재물·직업운 상품과 같은 내용입니다.
            </p>
          </SectionTitle>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {(moneyJob?.highlights ?? []).map((highlight) => (
              <li
                key={highlight}
                className="rounded-2xl border border-[#d8b46a]/15 bg-[#08101b]/60 px-4 py-3 text-[15px] leading-6 text-white/65"
              >
                <span className="mr-1.5 text-[#e7c982]">✓</span>
                {highlight}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d8b46a]/25 bg-[#d8b46a]/[0.05] px-4 py-3.5">
            <div>
              <p className="text-[15px] font-semibold text-white">재물·직업운 분석</p>
              <p className="mt-0.5 text-[13px] text-white/70">무료 맛보기로 원국과 오행을 먼저 확인할 수 있습니다.</p>
            </div>
            <p className="text-lg font-bold text-[#f0d18a]">{formatPrice(moneyJobPrice)}</p>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="RELATED" title="함께 보면 좋은 가이드" />
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {GUIDE_PAGES.filter((page) => page.href !== PATH).map((page) => (
              <Link
                key={page.href}
                href={page.href}
                className="rounded-2xl border border-white/[0.08] bg-[#08101b]/60 p-4 transition hover:border-[#d8b46a]/40"
              >
                <p className="text-[15px] font-semibold text-[#f0d18a]">{page.label} →</p>
                <p className="mt-1.5 break-keep text-[13px] leading-6 text-white/70">{page.short}</p>
              </Link>
            ))}
          </div>
        </SectionCard>

        <div className="rounded-[22px] border border-white/[0.07] bg-white/[0.02] p-4 text-[13px] leading-6 text-white/65 sm:p-5 sm:text-[15px]">
          재물운·직업운 해설은 전통적인 사주 명리 해석을 참고한 정보이며, 수익이나 취업·이직 결과를
          보장하지 않습니다. 중요한 재무·진로 결정은 전문가의 조언과 현실의 조건을 함께 살펴 주세요.
        </div>

        <FaqSection faqs={faqs} />

        <LandingCta
          title="2027년 내 돈과 일의 흐름, 무료 맛보기부터 확인해 보세요"
          description={`생년월일과 태어난 시간을 입력하면 사주 원국과 오행 분포, 핵심 성향을 0원으로 볼 수 있습니다. 재물과 직업을 더 깊이 살펴보려면 재물·직업운 분석 ${priceText(moneyJobPrice)}을 참고해 주세요.`}
          priceNote={buildPriceNote(products)}
        />
      </div>
    </LandingShell>
  );
}
