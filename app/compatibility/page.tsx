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

const PATH = "/compatibility" as const;

const TITLE = "사주 궁합 보는 법 — 오행 상생·상극과 일간 조합 가이드";
const DESCRIPTION =
  "사주 궁합 보는 법을 오행 상생·상극, 일간 10종의 관계, 지지의 합·충·형으로 정리했습니다. 궁합 분석 가격에 담기는 내용과 무료 AI 사주 맛보기로 내 사주부터 확인하는 방법도 안내합니다.";

function buildFaqs(products: Array<{ id: string; name: string; price: number }>): FaqItem[] {
  const compatPrice = priceText(priceOf(products, "compatibility", 19900));
  return [
  {
    question: "사주 궁합은 무엇을 기준으로 보나요?",
    answer:
      "두 사람의 사주에서 일간(일주의 천간)이 서로 어떤 관계인지, 오행 분포가 상생·상극으로 어떻게 맞물리는지, 일주와 년주 등 지지가 합·충·형·파·해를 이루는지, 서로에게 부족한 기운을 채워 주는지를 함께 살펴봅니다.",
  },
  {
    question: "궁합이 나쁘게 나오면 관계가 잘 안 되나요?",
    answer:
      "궁합은 관계의 가능성을 단정하는 점수가 아니라 서로의 차이와 강점을 이해하기 위한 참고 자료입니다. 충이나 상극이 있어도 서로를 자극하고 부족한 부분을 채워 주는 관계로 해석되는 경우가 많으며, 실제 관계는 대화와 노력이 더 큰 영향을 미칩니다.",
  },
  {
    question: "오행이 상극이면 궁합이 안 좋은 건가요?",
    answer:
      "아닙니다. 상극은 서로 억제하거나 긴장시키는 관계를 뜻하지만, 한쪽 기운이 지나치게 강할 때 다른 쪽이 균형을 잡아 주는 역할을 하기도 합니다. 중요한 것은 상극의 유무보다 두 사주 전체의 균형과 흐름을 함께 보는 것입니다.",
  },
  {
    question: "상대방의 태어난 시간을 모르면 궁합을 볼 수 없나요?",
    answer:
      "아니요. 태어난 시간(시주)을 모르더라도 생년월일로 계산한 년주·월주·일주만으로 궁합을 살펴볼 수 있습니다. 상대방의 태어난 시간을 알면 시주까지 더해져 더 구체적으로 볼 수 있습니다.",
  },
  {
    question: "사주 궁합 분석 가격과 포함 내용은 무엇인가요?",
    answer: `다온 사주의 궁합 분석은 ${compatPrice}이며 두 사람의 사주 원국·오행 비교, 잘 맞는 부분과 갈등 포인트, 감정·대화 방식의 차이, 관계를 오래 유지하는 방법을 담습니다. 무료 AI 사주 맛보기로 내 사주는 먼저 0원으로 확인할 수 있습니다.`,
  },
  ];
}

const GENERATION = [
  {
    flow: "목(木) → 화(火)",
    desc: "나무가 불을 살리듯, 한쪽의 아이디어와 계획이 다른 쪽의 표현과 열정을 북돋아 줍니다.",
  },
  {
    flow: "화(火) → 토(土)",
    desc: "불이 재가 되어 흙이 되듯, 표현과 열정이 안정과 결실로 이어지는 관계로 봅니다.",
  },
  {
    flow: "토(土) → 금(金)",
    desc: "땅이 쇠를 품듯, 신뢰와 기반이 결단력과 성과로 이어집니다.",
  },
  {
    flow: "금(金) → 수(水)",
    desc: "쇠가 물을 만들 듯, 원칙과 정리가 지혜와 유연함으로 이어집니다.",
  },
  {
    flow: "수(水) → 목(木)",
    desc: "물이 나무를 키우듯, 정보와 휴식이 새로운 성장의 씨앗이 됩니다.",
  },
];

const CONTROLS = [
  { flow: "목(木) → 토(土)", desc: "나무뿌리가 땅을 파고들 듯, 추진력이 안정을 흔드는 긴장 관계입니다." },
  { flow: "토(土) → 수(水)", desc: "땅이 물을 막듯, 현실적인 기준이 유연한 생각을 제어합니다." },
  { flow: "수(水) → 화(火)", desc: "물이 불을 끄듯, 냉정한 판단이 열정을 진정시키는 관계로 봅니다." },
  { flow: "화(火) → 금(金)", desc: "불이 쇠를 녹이듯, 열정과 표현이 원칙을 부드럽게 만듭니다." },
  { flow: "금(金) → 목(木)", desc: "쇠가 나무를 베듯, 결단력이 느슨한 계획을 다잡는 역할을 합니다." },
];

const DAY_MASTERS = [
  { stem: "갑목(甲木)", trait: "곧게 뻗는 큰 나무 — 리더십과 추진력, 성장 지향" },
  { stem: "을목(乙木)", trait: "유연한 덩굴과 화초 — 적응력과 섬세한 관계 맺기" },
  { stem: "병화(丙火)", trait: "환한 태양 — 활발함, 표현력, 공동체를 밝히는 기운" },
  { stem: "정화(丁火)", trait: "촛불·등불 — 따뜻한 집중력, 섬세한 열정" },
  { stem: "무토(戊土)", trait: "넓은 산과 대지 — 포용력, 신뢰, 중심을 잡는 기운" },
  { stem: "기토(己土)", trait: "논밭의 흙 — 현실 감각, 성실함, 돌보는 기운" },
  { stem: "경금(庚金)", trait: "단단한 쇠 — 결단력, 의리, 추진하는 힘" },
  { stem: "신금(辛金)", trait: "보석과 칼날 — 예리함, 미적 감각, 정교함" },
  { stem: "임수(壬水)", trait: "큰 바다와 강 — 포용력, 지혜, 넓은 시야" },
  { stem: "계수(癸水)", trait: "이슬과 샘물 — 섬세한 감수성, 관찰력, 유연함" },
];

const HARMONY_PAIRS = [
  { pair: "갑목(甲) · 기토(己)", name: "갑기합", note: "하늘의 기운이 땅으로 내려오는 짝 — 추진력과 현실 감각이 함께 움직입니다." },
  { pair: "을목(乙) · 경금(庚)", name: "을경합", note: "유연함과 결단력이 만나 서로의 부족함을 채워 주는 짝으로 봅니다." },
  { pair: "병화(丙) · 신금(辛)", name: "병신합", note: "표현력과 세밀함이 만나 감각과 실무가 어우러지는 짝입니다." },
  { pair: "정화(丁) · 임수(壬)", name: "정임합", note: "따뜻함과 지혜가 만나 서로를 깊이 이해하는 짝으로 해석합니다." },
  { pair: "무토(戊) · 계수(癸)", name: "무계합", note: "안정과 섬세함이 만나 땅과 비가 어울리듯 균형을 이룹니다." },
];

const BRANCH_RELATIONS = [
  { name: "육합(六合)", desc: "자·축, 인·해, 묘·술, 진·유, 사·신, 오·미처럼 짝을 이루어 서로 끌어당기는 관계입니다." },
  { name: "삼합(三合)", desc: "해·묘·미(목), 인·오·술(화), 사·유·축(금), 신·자·진(수)처럼 셋이 모여 강한 기운을 이루는 관계입니다." },
  { name: "충(沖)", desc: "자·오, 축·미, 인·신, 묘·유, 진·술, 사·해처럼 정반대에 놓여 변화와 충돌을 만드는 관계로 봅니다." },
  { name: "형(刑)", desc: "서로 견제하며 긴장을 만드는 관계로, 성장의 계기로 읽기도 하고 관계의 주의점으로 보기도 합니다." },
  { name: "파(破) · 해(害)", desc: "작은 틈이나 오해로 관계가 흔들리기 쉬운 자리로, 대화와 확인의 필요성을 알려 줍니다." },
];

export async function generateMetadata() {
  const config = await getSiteConfig();
  const compatPriceNoSpace = String(priceOf(config.products, "compatibility", 19900));
  return landingMetadata({
    path: PATH,
    title: TITLE,
    description: DESCRIPTION,
    keywords: [
      "사주 궁합",
      "궁합 보는 법",
      "오행 상생 상극",
      "일간 궁합",
      `사주 궁합 ${compatPriceNoSpace}원`,
      "커플 궁합",
      "궁합 분석",
    ],
  });
}

export default async function CompatibilityPage() {
  const config = await getSiteConfig();
  const products = config.products;
  const compat = products.find((product) => product.id === "compatibility");
  const compatPrice = priceOf(products, "compatibility", 19900);
  const faqs = buildFaqs(products);
  const jsonLd = landingJsonLd({
    path: PATH,
    name: TITLE,
    description: DESCRIPTION,
    faqs,
  });

  return (
    <LandingShell active={PATH} jsonLd={jsonLd}>
      <LandingBreadcrumb label="사주 궁합 가이드" />

      <header className="text-center sm:text-left">
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#d8b46a]">SAJU COMPATIBILITY</p>
        <h1 className="mt-3 break-keep text-3xl font-semibold leading-tight tracking-tight text-[#f2d99b] sm:text-4xl">
          사주 궁합 보는 법 — 오행 상생·상극과 일간 조합
        </h1>
        <p className="mt-4 break-keep text-[15px] leading-7 text-white/60 sm:text-[15px]">
          궁합은 &ldquo;잘 맞는다·안 맞는다&rdquo;를 단정하는 점수가 아닙니다. 두 사람의 사주에서
          기운이 어떻게 서로를 채워 주고 부딪히는지 살펴보는 과정입니다. 아래에서 오행 상생·상극,
          일간 10종의 관계, 지지의 합·충을 차근차근 확인해 보세요.
        </p>
      </header>

      <div className="mt-6 space-y-5">
        <SectionCard>
          <SectionTitle eyebrow="POINT 01" title="궁합에서 함께 보는 세 가지">
            <p>
              사주 궁합은 한 가지 요소만으로 결론 내리지 않습니다. 사람의 중심 기운, 오행의 균형,
              지지의 관계를 함께 놓고 읽습니다.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              [
                "01",
                "일간(日干)의 관계",
                "일주에서 천간에 해당하는 일간은 사주 해석의 중심입니다. 두 사람의 일간이 서로 생(生)하는지, 극(剋)하는지, 합(合)을 이루는지 봅니다.",
              ],
              [
                "02",
                "오행 분포와 상생·상극",
                "목·화·토·금·수의 분포를 비교해 한쪽에 부족한 기운을 다른 쪽이 채워 주는지, 같은 기운이 겹쳐 균형이 무너지지는 않는지 살펴봅니다.",
              ],
              [
                "03",
                "지지의 합·충·형·파·해",
                "일주·년주 등 지지가 육합·삼합을 이루면 서로 끌어당기는 관계로, 충·형을 이루면 변화와 긴장의 포인트로 참고합니다.",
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
          <SectionTitle eyebrow="POINT 02" title="오행 상생(相生) — 서로 살려 주는 흐름">
            <p>
              상생은 한 오행이 다음 오행을 낳아 키워 주는 관계입니다. 궁합에서는 서로의 기운을
              북돋아 주는 방향으로 해석합니다.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {GENERATION.map((item) => (
              <div key={item.flow} className="rounded-2xl border border-emerald-300/15 bg-emerald-300/[0.04] p-4">
                <p className="text-[15px] font-semibold text-emerald-200">{item.flow}</p>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4 text-center">
            <p className="text-[15px] font-semibold tracking-[0.14em] text-[#d8b46a]">상생 순환</p>
            <p className="mt-2 text-[15px] font-semibold text-white sm:text-base">
              목(木) → 화(火) → 토(土) → 금(金) → 수(水) → 목(木)
            </p>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 03" title="오행 상극(相剋) — 서로 제어하는 흐름">
            <p>
              상극은 한 오행이 다른 오행을 억제하는 관계입니다. 나쁜 것만은 아니고, 지나친 기운을
              다잡아 균형을 맞추는 역할을 하기도 합니다.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {CONTROLS.map((item) => (
              <div key={item.flow} className="rounded-2xl border border-rose-300/15 bg-rose-300/[0.04] p-4">
                <p className="text-[15px] font-semibold text-rose-200">{item.flow}</p>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4 text-center">
            <p className="text-[15px] font-semibold tracking-[0.14em] text-[#d8b46a]">상극 순환</p>
            <p className="mt-2 break-keep text-[15px] font-semibold text-white sm:text-base">
              목(木) → 토(土) → 수(水) → 화(火) → 금(金) → 목(木)
            </p>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 04" title="일간 10종 한 줄 정리">
            <p>
              내 일간이 무엇인지 알면 궁합을 읽는 첫걸음이 됩니다. 아래에서 내 일간과 상대의 일간을
              찾아 비교해 보세요. 일간은 만세력이나 무료 사주 맛보기에서 확인할 수 있습니다.
            </p>
          </SectionTitle>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {DAY_MASTERS.map((item) => (
              <div key={item.stem} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <p className="text-[15px] font-semibold text-[#f0d18a]">{item.stem}</p>
                <p className="mt-1 break-keep text-[15px] leading-6 text-white/55">{item.trait}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 05" title="일간 조합 예시 — 천간의 합(合)">
            <p>
              천간에는 두 글자가 서로 끌어당겨 새로운 기운을 이루는 합이 있습니다. 아래 다섯 짝은
              궁합에서 자주 언급되는 일간 조합입니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-2.5">
            {HARMONY_PAIRS.map((item) => (
              <div key={item.name} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[15px] font-semibold text-white">{item.pair}</p>
                  <span className="rounded-full border border-[#d8b46a]/40 px-2 py-0.5 text-[13px] font-semibold text-[#e7c982]">
                    {item.name}
                  </span>
                </div>
                <p className="mt-1.5 break-keep text-[15px] leading-6 text-white/55">{item.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 break-keep text-[13px] leading-6 text-white/60">
            * 합이 있다고 해서 관계가 무조건 잘 맞는다고 단정할 수 없고, 합이 없다고 해서 나쁜 것도
            아닙니다. 오행 분포와 지지 관계를 함께 보는 것이 중요합니다.
          </p>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="POINT 06" title="지지 관계 — 육합·삼합·충·형·파·해">
            <p>
              태어난 해·달·날의 지지(자·축·인·묘·진·사·오·미·신·유·술·해) 사이의 관계도 궁합에서
              함께 살펴봅니다.
            </p>
          </SectionTitle>
          <div className="mt-5 space-y-2.5">
            {BRANCH_RELATIONS.map((item) => (
              <div key={item.name} className="rounded-2xl border border-white/[0.07] bg-[#08101b]/60 p-4">
                <p className="text-[15px] font-semibold text-[#f0d18a]">{item.name}</p>
                <p className="mt-1 break-keep text-[15px] leading-6 text-white/55">{item.desc}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle eyebrow="SERVICE" title={`다온 사주 궁합 분석 — ${priceText(compatPrice)}`}>
            <p>
              두 사람의 사주 원국과 오행을 비교해 관계의 강점과 주의점을 정리해 드립니다. 아래 포함
              항목은 주문 화면의 궁합 분석 상품과 같은 내용입니다.
            </p>
          </SectionTitle>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {(compat?.highlights ?? []).map((highlight) => (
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
              <p className="text-[15px] font-semibold text-white">궁합 분석</p>
              <p className="mt-0.5 text-[13px] text-white/70">두 사람 모두의 생년월일(과 가능하면 태어난 시간)을 입력합니다.</p>
            </div>
            <p className="text-lg font-bold text-[#f0d18a]">{formatPrice(compatPrice)}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-white/70">
            <Link
              href="/2027-saju"
              className="text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2 hover:text-white"
            >
              2027 신년운세 가이드 보기
            </Link>
            <Link
              href="/wealth-career"
              className="text-[#e7c982] underline decoration-[#d8b46a]/40 underline-offset-2 hover:text-white"
            >
              재물·직업운 가이드 보기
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
          궁합 해설은 전통적인 사주 명리 해석을 참고한 정보로, 관계의 결과를 확정적으로 예측하지
          않습니다. 서로의 차이를 이해하는 참고 자료로 활용해 주세요.
        </div>

        <FaqSection faqs={faqs} />

        <LandingCta
          title={`내 사주 먼저 무료로 보고, 궁합은 ${priceText(compatPrice)}으로 확인해 보세요`}
          description={`무료 AI 사주 맛보기로 내 원국과 오행을 먼저 확인한 뒤, 궁합 분석 ${priceText(compatPrice)}으로 두 사람의 사주 원국·오행 비교, 잘 맞는 부분과 갈등 포인트, 관계를 오래 유지하는 방법을 받아볼 수 있습니다.`}
          priceNote={buildPriceNote(products)}
        />
      </div>
    </LandingShell>
  );
}
