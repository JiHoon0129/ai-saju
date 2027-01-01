import Link from "next/link";
import {
  LandingBreadcrumb,
  LandingCta,
  LandingShell,
  FaqSection,
  SectionCard,
  SectionTitle,
} from "@/components/SeoLanding";
import { getSiteConfig } from "@/lib/site-config";
import {
  buildPriceNote,
  landingJsonLd,
  landingMetadata,
  priceOf,
  priceText,
  type FaqItem,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

const PATH = "/zodiac" as const;

const TITLE = "2027 정미년 띠별 운세 — 12지신 띠별 운세 한눈에 보기";
const DESCRIPTION =
  "2027 정미년(양띠의 해) 12지신 띠별 운세 허브. 쥐·소·호랑이·토끼·용·뱀·말·양·원숭이·닭·개·돼지띠의 2027년 흐름과 관계·일·재물 참고 포인트를 한 페이지에서 확인하고 무료 AI 사주로 더 자세히 볼 수 있습니다.";

function buildFaqs(products: Array<{ id: string; name: string; price: number }>): FaqItem[] {
  const moneyJobPrice = priceText(priceOf(products, "money-job", 9900));
  const comprehensivePrice = priceText(priceOf(products, "comprehensive", 24900));
  return [
  {
    question: "2027년은 무슨 띠의 해인가요?",
    answer:
      "2027년은 정미년(丁未年)으로 십이지신 중 양(羊)띠의 해입니다. 사주에서 한 해의 기운은 입춘(2027년 2월 4일 무렵)부터 정미년으로 바뀌며, 2027년 1월은 입춘 전까지 2026년 병오년(말띠)의 기운에 해당합니다.",
  },
  {
    question: "내 띠는 음력 설날 기준인가요, 입춘 기준인가요?",
    answer:
      "사주에서 태어난 해의 지지(년주)는 음력 1월 1일이 아니라 입춘(立春)을 기준으로 정합니다. 양력 1월 1일부터 입춘 전날 사이에 태어났다면 달력상 해가 바뀌었어도 사주에서는 전 해의 띠로 계산되므로, 만세력 기준으로 확인하는 것이 정확합니다. 다온 사주도 만세력 기준으로 사주 원국을 계산합니다.",
  },
  {
    question: "띠별 운세는 어떻게 활용하면 좋나요?",
    answer:
      "띠별 운세는 태어난 해의 지지 한 글자만으로 본 간단한 요약입니다. 실제 사주 해석은 일주·월주·시주와 오행의 균형을 함께 봅니다. 같은 띠라도 태어난 날과 시간에 따라 흐름이 다르게 풀이되므로, 편안히 참고하는 정도로 보고 더 궁금한 부분은 내 사주로 확인해 보세요.",
  },
  {
    question: "내 띠에 맞는 2027년 운세를 더 자세히 볼 수 있나요?",
    answer: `생년월일과 태어난 시간을 입력하면 무료 AI 사주 맛보기로 원국과 오행, 핵심 성향을 확인할 수 있습니다. 2027년의 재물·직업 흐름은 재물·직업운 분석 ${moneyJobPrice}, 한 해 전체를 종합적으로 보려면 종합 사주 분석 ${comprehensivePrice}을 참고할 수 있습니다.`,
  },
  ];
}

type Zodiac = {
  id: string;
  emoji: string;
  name: string;
  hanja: string;
  years: string;
  headline: string;
  relation: string;
  summary: string;
  points: string[];
};

const ZODIACS: Zodiac[] = [
  {
    id: "rat",
    emoji: "🐭",
    name: "쥐띠",
    hanja: "子",
    years: "1960 · 1972 · 1984 · 1996 · 2008 · 2020년생",
    headline: "속도보다 정돈이 필요한 해",
    relation: "자수(子水)와 미토(未土)의 원진 관계로 보는 해",
    summary:
      "2027 정미년의 미토는 쥐띠의 자수와 서로 마찰을 빚는 자리(원진)로 해석되기도 합니다. 감정이 앞서거나 말이 오갈 때 오해가 생기기 쉬우니, 서두르기보다 한 번 더 확인하는 태도가 도움이 됩니다.",
    points: [
      "관계: 가까운 사이라도 예의와 경계를 지키면 오히려 신뢰가 깊어집니다.",
      "일·재물: 문서·계약·정산은 두 번 확인하고 충동 지출을 줄여 보세요.",
    ],
  },
  {
    id: "ox",
    emoji: "🐮",
    name: "소띠",
    hanja: "丑",
    years: "1961 · 1973 · 1985 · 1997 · 2009 · 2021년생",
    headline: "변화를 계기로 바꾸는 해",
    relation: "축토(丑土)와 미토(未土)가 충(沖)을 이루는 해",
    summary:
      "소띠의 축토와 정미년의 미토는 충 관계로 보아 이동·변화의 기운이 큰 해로 읽습니다. 환경이나 일의 방식이 바뀔 수 있으니 고집을 내려놓고 유연하게 대응하는 것이 참고 포인트입니다.",
    points: [
      "관계: 의견이 다를 때 결론을 서두르지 말고 근거를 맞춰 보세요.",
      "일·재물: 새 계획은 작은 시범부터 시작하고 생활 리듬을 일정하게 유지해 보세요.",
    ],
  },
  {
    id: "tiger",
    emoji: "🐯",
    name: "호랑이띠",
    hanja: "寅",
    years: "1962 · 1974 · 1986 · 1998 · 2010 · 2022년생",
    headline: "활동과 표현이 살아나는 해",
    relation: "인목(寅木)이 정화(丁火)를 생(生)하는 해",
    summary:
      "호랑이띠의 인목은 정화를 생하는 관계로 보아, 배움·도전·새 프로젝트처럼 밖으로 뻗어 나가는 활동에 기회가 많다고 해석합니다. 다만 의욕이 앞서 과열되지 않도록 속도를 조절하는 것이 좋습니다.",
    points: [
      "일: 준비해 둔 계획을 실행으로 옮기기 좋은 시기로 참고해 보세요.",
      "재물: 지출은 큰 항목부터 점검하고, 성과를 문서로 남겨 두세요.",
    ],
  },
  {
    id: "rabbit",
    emoji: "🐰",
    name: "토끼띠",
    hanja: "卯",
    years: "1963 · 1975 · 1987 · 1999 · 2011 · 2023년생",
    headline: "인연과 협력이 꽃피는 해",
    relation: "해묘미(亥卯未) 목 삼합으로 미토와 어울리는 해",
    summary:
      "토끼띠의 묘목은 정미년의 미토와 해묘미 삼합을 이루어, 사람을 통한 기회와 협력의 흐름을 살펴볼 수 있는 해입니다. 창작·기획·공동 작업에서 장점이 드러나기 쉽습니다.",
    points: [
      "관계: 도움을 주고받는 인연이 늘어나는 만큼 감정 소모도 관리해 보세요.",
      "일·재물: 협업 수익은 조건과 몫을 미리 정리해 두면 안정적입니다.",
    ],
  },
  {
    id: "dragon",
    emoji: "🐲",
    name: "용띠",
    hanja: "辰",
    years: "1964 · 1976 · 1988 · 2000 · 2012 · 2024년생",
    headline: "내실을 다지기 좋은 해",
    relation: "진토(辰土)와 미토(未土)가 토의 기운을 함께하는 해",
    summary:
      "용띠의 진토와 정미년의 미토는 모두 토로, 안정과 신뢰를 바탕으로 내실을 쌓기 좋은 해로 해석됩니다. 큰 변화보다 중장기 계획을 정리하고 기반을 점검하는 데 초점을 두어 보세요.",
    points: [
      "일: 실력과 평판을 함께 관리하면 다음 기회로 이어지기 쉽습니다.",
      "재물: 비상금·저축 계획을 점검하고 불확실한 제안은 신중히 검토하세요.",
    ],
  },
  {
    id: "snake",
    emoji: "🐍",
    name: "뱀띠",
    hanja: "巳",
    years: "1965 · 1977 · 1989 · 2001 · 2013 · 2025년생",
    headline: "집중력이 빛을 보는 해",
    relation: "사화(巳火)와 정화(丁火)로 화의 기운이 함께하는 해",
    summary:
      "뱀띠의 사화와 정화는 같은 화의 기운으로, 전문성과 집중력이 드러나기 쉬운 해로 봅니다. 한 가지 목표에 몰입해 성과를 낼 수 있지만, 과로와 컨디션 저하에는 주의가 필요합니다.",
    points: [
      "일: 전문 분야의 결과물을 정리해 보여 줄 좋은 기회로 참고해 보세요.",
      "관계·건강: 바쁠수록 휴식 시간을 먼저 정해 두는 것이 좋습니다.",
    ],
  },
  {
    id: "horse",
    emoji: "🐴",
    name: "말띠",
    hanja: "午",
    years: "1966 · 1978 · 1990 · 2002 · 2014 · 2026년생",
    headline: "귀한 인연이 모여 결실을 맺는 해",
    relation: "오화(午火)와 미토(未土)가 육합(六合)을 이루는 해",
    summary:
      "말띠의 오화는 정미년의 미토와 육합을 이루어, 사람과의 인연·협력이 힘이 되어 주는 해로 해석됩니다. 주변의 도움을 받아 계획을 마무리 짓기 좋습니다.",
    points: [
      "관계: 좋은 인연이 와도 조건을 충분히 확인하고 진행하세요.",
      "일·재물: 함께하는 일에서 성과를 나누는 기준을 분명히 해 두세요.",
    ],
  },
  {
    id: "goat",
    emoji: "🐑",
    name: "양띠",
    hanja: "未",
    years: "1967 · 1979 · 1991 · 2003 · 2015 · 2027년생",
    headline: "내 띠의 해를 맞아 새 방향을 세우는 해",
    relation: "2027 정미년의 지지 미(未)와 같은 자리인 해",
    summary:
      "양띠는 2027년의 띠(미)와 같은 자리에 놓여, 변화와 새 출발의 의욕이 커지기 쉬운 해로 봅니다. 하고 싶은 일이 많아지더라도 하나씩 차근차근 진행하는 것이 안정적입니다.",
    points: [
      "일: 새 목표는 우선순위를 정해 1~2가지부터 시작해 보세요.",
      "관계·재물: 말이 앞서지 않도록 여유를 두고, 지출 계획을 세워 두세요.",
    ],
  },
  {
    id: "monkey",
    emoji: "🐵",
    name: "원숭이띠",
    hanja: "申",
    years: "1968 · 1980 · 1992 · 2004 · 2016년생",
    headline: "재능을 수익으로 잇는 해",
    relation: "신금(申金)이 정화(丁火)의 다스림을 받는 해",
    summary:
      "원숭이띠의 신금은 정화가 다스리는 관계로 보아, 노력과 실무 능력으로 성과를 만들어 내는 해로 해석됩니다. 기술·기획·중개처럼 손과 머리가 함께 쓰이는 일에서 강점을 살려 보세요.",
    points: [
      "일: 성과를 숫자와 기록으로 남겨 두면 다음 기회에 도움이 됩니다.",
      "재물: 수입이 늘어도 지출과 피로를 함께 관리해야 오래 갑니다.",
    ],
  },
  {
    id: "rooster",
    emoji: "🐔",
    name: "닭띠",
    hanja: "酉",
    years: "1969 · 1981 · 1993 · 2005 · 2017년생",
    headline: "전문성과 세밀함이 통하는 해",
    relation: "유금(酉金)이 정화(丁火)의 다스림을 받는 해",
    summary:
      "닭띠의 유금은 정화의 다스림을 받아, 세밀함과 전문성이 인정받기 쉬운 해로 봅니다. 다만 작은 일에 신경이 쏠려 지치지 않도록 큰 목표와 우선순위를 함께 챙기세요.",
    points: [
      "일: 디테일이 중요한 업무에서 신뢰를 쌓기 좋은 시기로 참고해 보세요.",
      "관계·재물: 관계도 돈도 정리할 것은 깔끔하게 정리해 두세요.",
    ],
  },
  {
    id: "dog",
    emoji: "🐶",
    name: "개띠",
    hanja: "戌",
    years: "1970 · 1982 · 1994 · 2006 · 2018년생",
    headline: "휴식과 정리가 필요한 해",
    relation: "술토(戌土)와 미토(未土)가 형(刑)·파(破)의 자리로 보는 해",
    summary:
      "개띠의 술토와 정미년의 미토는 토의 기운이 겹치며 생각과 걱정이 많아지기 쉬운 해로 해석됩니다. 무리한 확장보다는 하던 일을 정리하고, 협업에서는 말과 약속을 분명히 하는 것이 좋습니다.",
    points: [
      "관계: 오해가 생기지 않도록 중요한 약속은 글로 남겨 두세요.",
      "건강·재물: 수면과 식사를 규칙적으로 하고 불필요한 지출을 줄여 보세요.",
    ],
  },
  {
    id: "pig",
    emoji: "🐷",
    name: "돼지띠",
    hanja: "亥",
    years: "1971 · 1983 · 1995 · 2007 · 2019년생",
    headline: "새 인연과 기회가 들어오는 해",
    relation: "해수(亥水)가 해묘미 삼합으로 미토와 어울리는 해",
    summary:
      "돼지띠의 해수는 정미년의 미토와 해묘미 삼합을 이루어 인연·협력·새 기회의 흐름을 참고해 볼 수 있는 해입니다. 다만 해수와 정화는 수극화의 관계로 보아, 마음의 여유와 체력 관리가 함께 필요합니다.",
    points: [
      "관계: 새로운 인연과 협업에서 감사의 표현을 아끼지 않으면 좋습니다.",
      "일·재물: 기회가 여러 개라면 하나를 골라 집중하는 편이 안정적입니다.",
    ],
  },
];

export const metadata = landingMetadata({
  path: PATH,
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "2027 띠별 운세",
    "2027 정미년 운세",
    "띠별 2027 운세",
    "양띠 2027",
    "쥐띠 2027",
    "소띠 2027",
    "12지신 운세",
  ],
});

export default async function ZodiacPage() {
  const config = await getSiteConfig();
  const products = config.products;
  const faqs = buildFaqs(products);
  const jsonLd = landingJsonLd({
    path: PATH,
    name: TITLE,
    description: DESCRIPTION,
    faqs,
  });
  const moneyJobPrice = priceOf(products, "money-job", 9900);
  const comprehensivePrice = priceOf(products, "comprehensive", 24900);
  return (
    <LandingShell active={PATH} jsonLd={jsonLd}>
      <LandingBreadcrumb label="2027 띠별 운세" />

      <header className="text-center sm:text-left">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">2027 ZODIAC</p>
        <h1 className="mt-3 break-keep text-3xl font-semibold leading-tight tracking-tight text-[#f2d99b] sm:text-4xl">
          2027 정미년 띠별 운세 — 12지신 한눈에 보기
        </h1>
        <p className="mt-4 break-keep text-[15px] leading-7 text-white/60 sm:text-[15px]">
          2027년은 십이지신 중 <strong className="text-[#e7c982]">양(羊)띠</strong>의 해입니다. 아래
          12개 카드에서 내 띠(또는 궁금한 띠)의 2027 정미년 흐름과 관계·일·재물 참고 포인트를 빠르게
          확인해 보세요. 띠별 운세는 지지 한 글자만 본 요약으로, 자세한 풀이는 생년월일시로 계산한
          내 사주 원국을 함께 봅니다.
        </p>
      </header>

      <div className="mt-7 rounded-[22px] border border-[#d8b46a]/15 bg-white/[0.035] p-4 sm:p-5">
        <p className="text-[13px] font-semibold tracking-[0.18em] text-[#d8b46a]">띠 바로가기</p>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {ZODIACS.map((z) => (
            <a
              key={z.id}
              href={`#${z.id}`}
              className="rounded-full border border-white/10 bg-[#08101b]/60 px-2 py-2 text-center text-[13px] font-medium text-white/70 transition hover:border-[#d8b46a]/50 hover:text-[#ead29a] sm:text-[15px]"
            >
              {z.emoji} {z.name}
            </a>
          ))}
        </div>
        <p className="mt-3 break-keep text-[13px] leading-6 text-white/65">
          사주에서 태어난 해의 띠는 입춘(2027년 2월 4일 무렵)을 기준으로 바뀝니다. 양력 1~2월 초에
          태어났다면 전 해 띠로 계산될 수 있으니 만세력 기준으로 확인해 보세요.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {ZODIACS.map((z) => (
          <section
            key={z.id}
            id={z.id}
            className="scroll-mt-28 rounded-[24px] border border-[#d8b46a]/15 bg-white/[0.035] p-5 sm:p-6"
          >
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#d8b46a]/40 bg-[#d8b46a]/[0.06] text-xl"
              >
                {z.emoji}
              </span>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {z.name} <span className="text-[15px] font-normal text-[#d8b46a]">({z.hanja})</span>
                </h2>
                <p className="mt-0.5 text-[13px] leading-6 text-white/65">{z.years}</p>
              </div>
            </div>
            <p className="mt-4 text-[15px] font-semibold text-[#f0d18a]">{z.headline}</p>
            <p className="mt-1 text-[13px] text-white/65">{z.relation}</p>
            <p className="mt-3 break-keep text-[15px] leading-7 text-white/60">{z.summary}</p>
            <ul className="mt-4 space-y-1.5 border-t border-white/[0.07] pt-3">
              {z.points.map((point) => (
                <li key={point} className="break-keep text-[15px] leading-6 text-white/75">
                  · {point}
                </li>
              ))}
            </ul>
            <Link
              href="/?start=1"
              className="mt-4 inline-flex text-[15px] font-semibold text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2 hover:text-white"
            >
              내 사주로 2027년 더 자세히 보기 →
            </Link>
          </section>
        ))}
      </div>

      <div className="mt-6 space-y-5">
        <SectionCard>
          <SectionTitle eyebrow="GUIDE" title="띠별 운세를 볼 때 알아 두면 좋은 점">
            <p>
              띠는 태어난 해의 지지로 사주 원국의 년주(年柱)에 해당합니다. 같은 양띠라도 태어난 달과
              날, 시간에 따라 사주 여덟 글자가 달라지므로 띠별 운세는 큰 흐름을 가늠하는 참고 자료로
              보는 것이 좋습니다.
            </p>
          </SectionTitle>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["년주(띠)", "태어난 해의 기운으로, 어린 시절의 환경과 사회적 배경을 함께 읽는 자리입니다."],
              ["일주(나)", "태어난 날의 천간·지지로, 사주 해석의 중심이 되는 나 자신의 자리입니다."],
              ["2027 세운", "정미년의 정화·미토가 내 원국과 생·극·합·충을 이루는지 함께 살펴봅니다."],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <h3 className="text-[15px] font-semibold text-[#f0d18a]">{title}</h3>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/75">{desc}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="rounded-[22px] border border-white/[0.07] bg-white/[0.02] p-4 text-[13px] leading-6 text-white/65 sm:p-5 sm:text-[15px]">
          띠별 운세는 전통적인 십이지 해석을 참고한 정보이며, 특정한 결과를 단정하거나 보장하지
          않습니다. 관계·건강·돈에 관한 큰 결정은 현실의 조건과 전문가의 조언을 함께 살펴 주세요.
        </div>

        <FaqSection faqs={faqs} />

        <LandingCta
          title="내 띠만으로는 부족하다면, 내 사주로 확인해 보세요"
          description={`생년월일과 태어난 시간을 입력하면 년주·월주·일주·시주와 오행 분포를 계산해 무료 AI 사주 맛보기를 볼 수 있습니다. 2027년 재물·직업 흐름은 재물·직업운 ${priceText(moneyJobPrice)}, 한 해 전체는 종합 사주 분석 ${priceText(comprehensivePrice)}으로 확인할 수 있습니다.`}
          priceNote={buildPriceNote(products)}
        />
      </div>
    </LandingShell>
  );
}
