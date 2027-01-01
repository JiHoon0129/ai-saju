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
  buildAllPriceAnswer,
  buildPriceNote,
  landingJsonLd,
  landingMetadata,
  priceOf,
  priceText,
  type FaqItem,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

const PATH = "/2027-saju" as const;

const TITLE = "2027 정미년 신년운세 — 연·월·오행으로 보는 한 해의 흐름";
const DESCRIPTION =
  "2027 정미년(丁未年) 신년운세 가이드. 정화와 미토가 만나는 해의 상징, 절기 기준 월별 흐름, 오행별 체크 포인트와 신년운세를 보는 순서를 정리했습니다. 무료 AI 사주 맛보기로 내 사주 원국부터 확인해 보세요.";

function buildFaqs(products: Array<{ id: string; name: string; price: number }>): FaqItem[] {
  return [
    {
      question: "2027년은 어떤 해인가요?",
      answer:
        "2027년은 육십갑자로 정미년(丁未年)입니다. 천간 정(丁)은 음(陰)의 화(火), 지지 미(未)는 토(土)이며 십이지신으로는 양(羊)에 해당합니다. 전통적으로 정화는 촛불·등불처럼 주변을 밝히는 불, 미토는 여름 끝자락의 마른 땅으로 결실을 저장하는 기운으로 상징됩니다.",
    },
    {
      question: "신년운세는 사주에서 어떤 부분을 보나요?",
      answer:
        "한 해의 흐름은 세운(년운)이라 하여 그 해의 천간·지지를 내 사주 원국(년주·월주·일주·시주)과 함께 살펴봅니다. 일간과의 생·극 관계, 지지의 합·충, 부족하거나 넘치는 오행, 절기 기준 월운을 함께 보며 시기별로 어떤 점을 조심하고 활용할지 참고합니다.",
    },
    {
      question: "생년월일만 입력해도 2027 신년운세를 볼 수 있나요?",
      answer:
        "네. 생년월일과 성별을 입력하면 년주·월주·일주와 오행 분포를 계산해 무료 사주 맛보기를 볼 수 있습니다. 태어난 시간(시진)까지 입력하면 시주가 더해져 원국이 한 층 구체적으로 완성됩니다.",
    },
    {
      question: "2027 신년운세 리포트는 얼마인가요?",
      answer: buildAllPriceAnswer(products),
    },
  ];
}

const YEAR_SYMBOLS = [
  { label: "천간", value: "정(丁)", detail: "음(陰)의 화(火) · 촛불·등불 같은 불" },
  { label: "지지", value: "미(未)", detail: "토(土) · 여름 끝자락의 마른 땅, 결실 저장" },
  { label: "띠", value: "양(羊)", detail: "십이지신 8번째 · 未" },
  { label: "오행", value: "화(火) · 토(土)", detail: "불이 흙을 낳는 상생의 짝" },
];

const MONTHS = [
  { month: "1월", term: "1/5 소한 ~ 2/4 입춘 전", ganZhi: "신축(辛丑)", note: "2026년 병오년의 마지막 달 — 한 해 마무리와 정산" },
  { month: "2월", term: "2/4 입춘 ~ 3/6 경칩 전", ganZhi: "임인(壬寅)", note: "정미년의 시작 — 계획과 방향 정리" },
  { month: "3월", term: "3/6 경칩 ~ 4/5 청명 전", ganZhi: "계묘(癸卯)", note: "관계·소통·협력 — 사람을 통한 기회" },
  { month: "4월", term: "4/5 청명 ~ 5/6 입하 전", ganZhi: "갑진(甲辰)", note: "정리와 실행 — 미뤄둔 일 점검" },
  { month: "5월", term: "5/6 입하 ~ 6/6 망종 전", ganZhi: "을사(乙巳)", note: "표현과 집중 — 능력 드러내기" },
  { month: "6월", term: "6/6 망종 ~ 7/7 소서 전", ganZhi: "병오(丙午)", note: "활동량 증가 — 과로와 지출 주의" },
  { month: "7월", term: "7/7 소서 ~ 8/8 입추 전", ganZhi: "정미(丁未)", note: "한 해의 기운이 겹치는 달 — 결정은 신중하게" },
  { month: "8월", term: "8/8 입추 ~ 9/8 백로 전", ganZhi: "무신(戊申)", note: "성과 점검과 수확 — 중간 결산" },
  { month: "9월", term: "9/8 백로 ~ 10/8 한로 전", ganZhi: "기유(己酉)", note: "세밀함과 정리 — 문서·계약 확인" },
  { month: "10월", term: "10/8 한로 ~ 11/7 입동 전", ganZhi: "경술(庚戌)", note: "마무리와 저축 — 지출 관리" },
  { month: "11월", term: "11/7 입동 ~ 12/7 대설 전", ganZhi: "신해(辛亥)", note: "재정비와 휴식 — 내실 쌓기" },
  { month: "12월", term: "12/7 대설 ~ 1/6 소한 전", ganZhi: "임자(壬子)", note: "한 해 마감 — 다음 해 준비" },
];

const ELEMENT_POINTS = [
  {
    name: "목(木)",
    color: "text-emerald-300",
    strong: "추진력과 계획성이 앞서는 편이라면 2027년에는 불(火)을 키우는 표현과 실행이 잘 이어질 수 있습니다. 다만 기획만 커지지 않도록 마감 기한을 함께 정해 두는 것이 좋습니다.",
    weak: "목이 부족하다고 해석된다면 성장·학습처럼 천천히 쌓이는 루틴을 만들어 보세요. 새 시작보다 꾸준함에 초점을 두면 안정적으로 흐름을 만들 수 있습니다.",
  },
  {
    name: "화(火)",
    color: "text-rose-300",
    strong: "정화와 같은 기운이 겹치는 편이라면 의욕과 표현력이 살아나지만, 감정 기복이나 과열로 이어질 수 있습니다. 결정은 한 박자 쉬고, 수면·휴식을 일정에 함께 넣어 두세요.",
    weak: "불이 약하다고 해석된다면 사람 앞에 나서는 일이나 발표·기록처럼 드러내는 활동을 조금씩 늘려 보세요. 작은 성과를 눈에 보이게 정리해 두는 것이 도움이 됩니다.",
  },
  {
    name: "토(土)",
    color: "text-amber-300",
    strong: "미토와 같은 토의 기운이 강하다면 신뢰·중재·안정에 강점이 있습니다. 다만 걱정이 많아지거나 변화를 미루기 쉬우니, 작은 변화부터 시도하고 주변에 결정을 공유해 보세요.",
    weak: "토가 부족하다고 해석된다면 저축·정리·생활 리듬처럼 기반을 다지는 일에 신경 써 보세요. 책상·서류·일정을 정리하는 것만으로도 흐름이 한결 안정될 수 있습니다.",
  },
  {
    name: "금(金)",
    color: "text-slate-200",
    strong: "금이 강하다면 기준과 원칙이 분명한 편입니다. 2027년에는 정화가 금을 다스리는 관계로 보아, 고집보다 유연한 소통이 성과를 가른다는 참고 포인트가 있습니다.",
    weak: "금이 약하다고 해석된다면 계약·문서·정산처럼 경계를 분명히 하는 절차를 챙겨 보세요. 세부 사항을 한 번 더 확인하는 습관이 재물과 신뢰를 지켜 줍니다.",
  },
  {
    name: "수(水)",
    color: "text-sky-300",
    strong: "수가 강하다면 생각과 정보가 많은 편입니다. 정화·미토의 해에는 머릿속 계획을 문서로 옮기고 하나씩 실행에 옮기는 것이 중요합니다.",
    weak: "수가 부족하다고 해석된다면 감정·휴식·정보 수집의 균형을 살펴보세요. 물을 마시고 잠을 충분히 자는 기본적인 생활 리듬이 판단력을 지켜 줍니다.",
  },
];

export const metadata = landingMetadata({
  path: PATH,
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "2027 신년운세",
    "2027 정미년",
    "정미년 운세",
    "2027 사주",
    "신년운세",
    "2027 운세",
    "AI 신년운세",
  ],
});

export default async function Saju2027Page() {
  // 가격은 관리자 설정(getSiteConfig)과 동기화해 표시가 드리프트되지 않게 합니다.
  const config = await getSiteConfig();
  const products = config.products.map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    description: product.description,
  }));
  const faqs = buildFaqs(products);
  const jsonLd = landingJsonLd({
    path: PATH,
    name: TITLE,
    description: DESCRIPTION,
    faqs,
  });
  return (
    <LandingShell active={PATH} jsonLd={jsonLd}>
      <LandingBreadcrumb label="2027 정미년 신년운세" />

      <header className="text-center sm:text-left">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">2027 NEW YEAR SAJU</p>
        <h1 className="mt-3 break-keep text-3xl font-semibold leading-tight tracking-tight text-[#f2d99b] sm:text-4xl">
          2027 정미년(丁未年) 신년운세 가이드
        </h1>
        <p className="mt-4 break-keep text-[15px] leading-7 text-white/60 sm:text-[15px]">
          2027년은 천간 <strong className="text-[#e7c982]">정(丁)</strong>과 지지{" "}
          <strong className="text-[#e7c982]">미(未)</strong>가 만나는 정미년입니다. 사주에서는 한 해의
          흐름을 내 사주 원국과 그 해의 기운을 겹쳐 읽습니다. 같은 정미년이라도 사람마다 다르게
          해석되므로, 아래 내용은 2027년을 이해하는 참고 기준으로 활용해 주세요.
        </p>
      </header>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {YEAR_SYMBOLS.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-[#d8b46a]/15 bg-white/[0.035] p-4"
          >
            <p className="text-[13px] font-semibold tracking-[0.18em] text-[#d8b46a]">{item.label}</p>
            <p className="mt-1.5 text-lg font-semibold text-white">{item.value}</p>
            <p className="mt-1.5 break-keep text-[13px] leading-6 text-white/70">{item.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-5">
        <SectionCard>
          <SectionTitle eyebrow="POINT 01" title="2027년을 읽는 세 가지 관점">
            <p>
              신년운세는 한 해의 간지만 따로 보지 않습니다. 내 사주 원국과 어떤 관계를 맺는지에 따라
              같은 해라도 받아들이는 방향이 달라집니다.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              [
                "01",
                "세운(년운)",
                "2027년의 천간 정(丁)·지지 미(未)가 내 사주 원국과 어떤 생·극·합·충 관계인지 살펴봅니다. 한 해의 큰 방향을 보는 기본입니다.",
              ],
              [
                "02",
                "월운(절기 기준)",
                "한 해 안에서도 절기마다 월건이 달라집니다. 중요한 결정이나 일정을 잡을 때 한 해 전체 흐름과 월별 흐름을 함께 봅니다.",
              ],
              [
                "03",
                "오행 균형",
                "부족한 오행과 넘치는 오행을 확인하고, 올해 강해지는 기운을 어떻게 채우고 조절할지 참고합니다.",
              ],
            ].map(([n, title, desc]) => (
              <div key={n} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <p className="text-[13px] tracking-[0.2em] text-[#d8b46a]">{n}</p>
                <h3 className="mt-2 text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 break-keep text-[15px] leading-6 text-white/75">{desc}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 02" title="2027 정미년 월별 흐름 (절기 기준)">
            <p>
              사주에서 한 해의 월주는 양력 1일이 아니라 절기(입춘·경칩·청명 등)를 기준으로 바뀝니다.
              아래 표는 2027년 각 달의 절기 구간과 월건, 전통적으로 함께 읽는 참고 키워드를 정리한
              것입니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-2 sm:hidden">
            {MONTHS.map((row) => (
              <div key={row.month} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-semibold text-white">{row.month}</p>
                  <p className="text-[15px] font-semibold text-[#e7c982]">{row.ganZhi}</p>
                </div>
                <p className="mt-0.5 text-[13px] text-white/65">{row.term}</p>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55">{row.note}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[560px] border-collapse text-left text-[15px] sm:text-[15px]">
              <thead>
                <tr className="border-b border-white/10 text-[13px] tracking-wide text-[#d8b46a]">
                  <th className="px-3 py-2.5 font-semibold">월</th>
                  <th className="px-3 py-2.5 font-semibold">절기 구간</th>
                  <th className="px-3 py-2.5 font-semibold">월건</th>
                  <th className="px-3 py-2.5 font-semibold">참고 키워드</th>
                </tr>
              </thead>
              <tbody>
                {MONTHS.map((row) => (
                  <tr key={row.month} className="border-b border-white/[0.06] text-white/60">
                    <td className="px-3 py-2.5 font-semibold text-white">{row.month}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-white/70">{row.term}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[#e7c982]">{row.ganZhi}</td>
                    <td className="px-3 py-2.5">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 break-keep text-[13px] leading-6 text-white/60">
            * 월건은 2027년 정미년을 기준으로 계산한 절기 월주이며, 태어난 시각에 따라 입춘·절입일
            전후로 하루 안에서 달라질 수 있습니다. 월별 키워드는 일반적인 참고용입니다.
          </p>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 03" title="오행별 2027년 체크 포인트">
            <p>
              내 사주에서 어떤 오행이 강하거나 약한지에 따라 정미년의 화(火)·토(土) 기운을 다르게
              받아들일 수 있습니다. 아래는 참고용 해설입니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-3">
            {ELEMENT_POINTS.map((el) => (
              <div key={el.name} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4 sm:p-5">
                <h3 className={`text-base font-semibold ${el.color}`}>{el.name}</h3>
                <p className="mt-2 break-keep text-[15px] leading-6 text-white/55 sm:text-[15px]">
                  <span className="font-semibold text-white/75">강하게 해석될 때 · </span>
                  {el.strong}
                </p>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55 sm:text-[15px]">
                  <span className="font-semibold text-white/75">약하게 해석될 때 · </span>
                  {el.weak}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="CHECKLIST" title="신년운세를 볼 때 확인하는 순서">
            <ol className="mt-1 space-y-2.5">
              {[
                "내 사주에서 일간(일주의 천간)이 무엇인지 확인합니다. 갑목·을목·병화·정화·무토·기토·경금·신금·임수·계수 중 하나입니다.",
                "일간과 2027년의 천간 정(丁)이 어떤 관계인지 살펴봅니다. 같은 기운인지, 생하는지, 극하는지에 따라 표현과 집중의 방식이 달라집니다.",
                "지지 미(未)가 내 사주의 지지들과 합·충·형·파·해를 이루는지 확인합니다. 이동, 관계 변화, 정리의 신호로 읽기도 합니다.",
                "목·화·토·금·수 중 어느 오행이 넘치고 부족한지 봅니다. 올해 강해지는 화·토를 보완재로 쓸지 조절할지 참고합니다.",
                "절기 기준 월별 흐름을 함께 놓고, 중요한 일정이 어느 달에 몰려 있는지 점검합니다.",
              ].map((text, index) => (
                <li key={index} className="flex gap-3 text-[15px] leading-7 text-white/60">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#d8b46a]/40 text-[13px] font-semibold text-[#e7c982]">
                    {index + 1}
                  </span>
                  <span className="break-keep">{text}</span>
                </li>
              ))}
            </ol>
          </SectionTitle>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="PRODUCTS" title="다온 사주 상품과 가격">
            <p>
              무료 AI 사주 맛보기로 원국과 오행을 먼저 확인한 뒤, 궁금한 영역만 골라 더 자세한 분석을
              받아볼 수 있습니다. 아래는 홈페이지 기본 가격이며, 실제 결제 전 주문 화면의 표시 가격을
              확인해 주세요.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#08101b]/60 px-4 py-3.5"
              >
                <div>
                  <p className="text-[15px] font-semibold text-white">{product.name}</p>
                  <p className="mt-1 break-keep text-[13px] leading-6 text-white/70">{product.description}</p>
                </div>
                <p className="shrink-0 text-[15px] font-bold text-[#f0d18a]">{formatPrice(product.price)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-white/70">
            <Link href="/wealth-career" className="text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2 hover:text-white">
              2027 재물·직업운 가이드 보기
            </Link>
            <Link href="/zodiac" className="text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2 hover:text-white">
              띠별 2027 운세 보기
            </Link>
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
          이 페이지의 운세 해설은 전통적인 사주 명리 해석을 참고한 정보이며, 미래를 확정적으로
          예측하지 않습니다. 큰 결정은 현실의 조건과 전문가의 조언을 함께 살펴 주세요.
        </div>

        <FaqSection faqs={faqs} />

        <LandingCta
          title="2027년 내 사주부터 무료로 확인해 보세요"
          description={`생년월일과 태어난 시간을 입력하면 사주 원국과 오행 분포, 핵심 성향을 무료 AI 사주 맛보기로 볼 수 있습니다. 더 자세한 한 해의 흐름은 재물·직업운 ${priceText(priceOf(products, "money-job", 9900))}, 종합 사주 분석 ${priceText(priceOf(products, "comprehensive", 24900))}으로 확인할 수 있습니다.`}
          priceNote={buildPriceNote(products)}
        />
      </div>
    </LandingShell>
  );
}
