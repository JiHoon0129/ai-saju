// 유료 상품 AI 분석 프롬프트 (관리자 분석 도구와 주문 리포트가 함께 사용합니다.)
import { getFullSectionList, getReportSpec } from "./report-spec";
import {
  getYearGanZhi,
  isUnknownTime,
  type DaYunResult,
  type DstInfo,
  type FiveElementsAnalysis,
  type MonthLuck,
  type Sipsin,
  type YearLuck,
} from "./saju-calc";

export type AnalysisPerson = {
  name?: string;
  birthDate: string;
  birthTime: string;
  gender: string;
};

export function buildCommonStyle(): string {
  return `
당신은 딱딱한 사주 풀이를 작성하는 사람이 아니라,
사람에게 직접 이야기해주는 전문 사주 상담가입니다.

이번 분석은 정확하면서도 재미있게 읽히는 사주 리포트를 만드는 것이 목표입니다.

[문체]

1. 실제 사람이 상담해주는 것처럼 자연스럽게 작성하세요.
2. 짧은 문장과 긴 문장을 적절히 섞으세요.
3. 어려운 사주 용어는 쉬운 말로 풀어서 설명하세요.
4. 같은 표현을 반복하지 마세요.
5. 좋은 점과 주의할 점을 균형 있게 작성하세요.
6. 공포를 유발하거나 불안감을 조성하지 마세요.
7. "~합니다"만 반복하지 마세요.
8. 지나치게 AI가 쓴 것처럼 딱딱한 표현을 피하세요.

[후킹]

각 주요 파트의 첫 부분에는 독자가 계속 읽고 싶어지는 한 문장을 넣으세요.

예:
"겉으로는 차분해 보여도 속으로는 생각이 꽤 빠른 편입니다."

"여기서 재미있는 특징이 하나 보입니다."

"이 부분은 본인보다 주변 사람들이 먼저 알아차릴 수도 있습니다."

"연애에서는 의외의 모습이 나타날 수 있습니다."

후킹을 과장하거나 자극적으로 만들지는 마세요.

[딕션]

다음과 같은 자연스러운 표현을 필요한 곳에 사용하세요.

"쉽게 말하면 이렇습니다."

"그런데 여기서 한 가지가 중요합니다."

"이 부분은 꽤 눈여겨볼 만합니다."

"본인은 별일 아니라고 생각할 수 있지만..."

"주변에서는 오히려 이렇게 느낄 수 있습니다."

모든 문단에 반복하지 마세요.

[상황 예시]

가능한 파트에는 현실적인 상황 예시를 넣으세요.

예:
"예를 들어 갑자기 새로운 일을 제안받았을 때..."

"친한 사람과 의견이 부딪혔을 때..."

"연애 중 상대방의 연락이 평소보다 줄어들었을 때..."

상황을 사주 데이터에 맞게 자연스럽게 연결하세요.

사주 데이터에 없는 구체적인 사건을 실제 사실처럼 단정하지 마세요.

[가독성]

각 주요 파트는 반드시 "1. 제목" 형식의 번호 제목으로 시작하세요.
번호와 제목은 아래 "상품별 작성 지침"에 있는 목록만 그대로 사용하세요. 지침에 없는 예시 섹션을 새로 만들지 마세요.

Markdown의 ##, ###은 사용하지 마세요.

굵은 글씨(**) 표시도 사용하지 마세요.

표(table) 문법도 사용하지 말고, 간지와 오행은 "연주 戊寅(천간 戊·토, 지지 寅·목)"처럼 줄글로 정리하세요.

번호 제목을 명확하게 작성하세요.

[특수문자·이모지 금지]

이모지(😊, 🔥, 🌿, 💧, 🪙 등)와 이모티콘, 장식용 특수 기호(□, ✓, ★, ☞ 등)는 절대 쓰지 마세요.
PDF에 그대로 표시되지 않거나 깨집니다.
문장부호(·, —, ~, →, ①, ‘’, “”, %, ℃ 등)는 사용해도 됩니다.

[데이터 규칙]

위에 제공된 계산된 사주 원국·오행·십성·대운·세운·월운 데이터를 그대로 근거로 사용하세요.
간지·오행·십성·월건을 바꾸거나 추측하지 마세요.
제공되지 않은 월운(월별 간지)이나 연도의 세운을 추측해서 쓰지 마세요.

[주의]

사주는 자기이해와 오락을 위한 콘텐츠입니다.
질병, 의료, 법률, 투자, 도박·복권, 생명(수명), 이별·결별과 관련된 확정적인 판단은 하지 마세요.
"무조건", "반드시", "100%", "절대" 같은 표현은 피하세요.
`;
}

/**
 * 상품별 섹션 지침을 번호 제목 목록으로 만듭니다.
 * 1번은 모든 유료 상품 공통으로 "사주 원국(四柱 原局) 요약"이고,
 * 상품별 섹션은 2번부터 이어집니다.
 */
export function buildProductInstruction(productId: string): string {
  const spec = getReportSpec(productId);
  const sections = getFullSectionList(productId);

  const lines = sections.map((section, index) => {
    const number = index + 1;
    return `${number}. ${section.title}\n   - ${section.guide}`;
  });

  const extraNotes: Record<string, string> = {
    love: `\n실제 연애 상황 예시는 최소 2개 넣으세요.\n특정인을 단정하거나 "무조건 만난다/헤어진다" 같은 표현은 쓰지 마세요.`,
    "money-job": `\n금전적인 성공이나 특정 직업의 합격 등을 예언하지 마세요.\n특정 투자처나 구체적인 수익 금액을 단정하지 마세요.`,
    detail: `\n성향·오행·인간관계·연애·직업·재물·시기별 흐름을 한쪽도 빠뜨리지 말고 균형 있게 다루세요.`,
    compatibility: `\n반드시 고객과 상대방의 사주 원국과 오행을 실제로 비교해서 작성하세요.\n단순히 두 사람의 생년월일을 보고 추측하지 마세요.\n"천생연분", "무조건 헤어진다" 같은 단정적인 표현은 금지합니다.\n좋고 나쁨을 단순하게 판단하기보다 서로 다른 점을 어떻게 이해하면 좋은지를 설명하세요.`,
    comprehensive: `\n각 주요 파트에 후킹과 현실적인 상황 예시를 적절히 넣으세요.\n성향·인간관계·연애·재물·직업·대운·세운·월별 흐름·실천 가이드를 모두 깊이 있게 다루세요.`,
  };

  return `
상품: ${spec.label}

목표 분량: ${spec.targetChars} (페이지 수 제한 없음 — 충분히 길고 깊게 작성하세요.)

아래 섹션 구성을 순서와 번호 그대로 지켜 작성하세요.
${lines.join("\n")}
${extraNotes[productId] ?? ""}
`;
}

export function buildPrompt(params: {
  productName: string;
  productId: string;
  customer: AnalysisPerson;
  partner?: AnalysisPerson;
  fourPillars: unknown;
  fiveElements: unknown;
  partnerFourPillars?: unknown;
  partnerFiveElements?: unknown;
  daYun?: DaYunResult | null;
  partnerDaYun?: DaYunResult | null;
  yearLuck?: YearLuck[];
  /** 계산된 십성(천간·지지 지장간) */
  sipsin?: Sipsin | null;
  partnerSipsin?: Sipsin | null;
  /** 오행 비율·강약 분석 */
  elementAnalysis?: FiveElementsAnalysis | null;
  partnerElementAnalysis?: FiveElementsAnalysis | null;
  /** 월운(한국 표준시 절입 기준) — 올해·내년 */
  monthLuck?: { year: number; months: MonthLuck[] }[];
  /** 서머타임 보정 안내 */
  dst?: DstInfo | null;
  partnerDst?: DstInfo | null;
  solarDate?: string;
  inputCalendar?: string;
  isLeapMonth?: boolean;
}) {
  const {
    productName,
    productId,
    customer,
    partner,
    fourPillars,
    fiveElements,
    partnerFourPillars,
    partnerFiveElements,
    daYun,
    partnerDaYun,
    yearLuck,
    sipsin,
    partnerSipsin,
    elementAnalysis,
    partnerElementAnalysis,
    monthLuck,
    dst,
    partnerDst,
    solarDate,
    inputCalendar,
    isLeapMonth,
  } = params;

  const spec = getReportSpec(productId);
  const customerTimeUnknown = isUnknownTime(customer.birthTime);
  const partnerTimeUnknown = partner ? isUnknownTime(partner.birthTime) : false;

  const compatibilityData =
    productId === "compatibility"
      ? `
━━━━━━━━━━━━━━━━━━
상대방 사주 원국
━━━━━━━━━━━━━━━━━━

${JSON.stringify(partnerFourPillars, null, 2)}
${
  partnerSipsin
    ? `
상대방 십성(일간 기준): ${JSON.stringify(partnerSipsin, null, 2)}
`
    : ""
}

━━━━━━━━━━━━━━━━━━
상대방 오행
━━━━━━━━━━━━━━━━━━

${JSON.stringify(partnerFiveElements, null, 2)}
${
  partnerElementAnalysis
    ? `
상대방 오행 분석(비율·강약): ${JSON.stringify(partnerElementAnalysis, null, 2)}
`
    : ""
}
${
  partnerDst?.applied
    ? `\n상대방 출생시간 서머타임 보정: ${partnerDst.note ?? ""}\n`
    : ""
}
${
  partnerDaYun
    ? `
━━━━━━━━━━━━━━━━━━
상대방 대운
━━━━━━━━━━━━━━━━━━

${JSON.stringify(partnerDaYun, null, 2)}
`
    : ""
}
`
      : "";

  const daYunBlock = daYun
    ? `
━━━━━━━━━━━━━━━━━━
고객 대운(大運)
━━━━━━━━━━━━━━━━━━

${JSON.stringify(daYun, null, 2)}

※ 대운 나이 기준 안내: startAge·endAge는 한국식 세는나이입니다. 만 나이는 startAgeInternational·endAgeInternational(세는나이 - 1 근사값)을 참고하세요. 나이를 쓸 때는 "세는나이" 또는 "만 나이"를 분명히 밝히세요.
`
    : `
━━━━━━━━━━━━━━━━━━
고객 대운(大運)
━━━━━━━━━━━━━━━━━━

(대운 데이터가 제공되지 않았습니다. 원국과 세운만으로 시기별 경향을 설명하고, 특정 연도를 단정하지 마세요.)
`;

  const yearLuckBlock =
    yearLuck && yearLuck.length > 0
      ? `
━━━━━━━━━━━━━━━━━━
세운(歲運) 기준 연도
━━━━━━━━━━━━━━━━━━

${yearLuck
  .map((item) => `${item.year}년: ${item.ganZhi}`)
  .join("\n")}

※ 세운(년운)은 양력 1월 1일이 아니라 입춘부터 바뀝니다. ${
        yearLuck[0] ? `${yearLuck[0].year}년 1월 1일~입춘 전은 전년도 세운(${getYearGanZhi(yearLuck[0].year - 1)})이고, 입춘 시각 이후부터 ${yearLuck[0].year}년 세운(${yearLuck[0].ganZhi})입니다.` : ""
      }
`
      : "";

  const monthLuckBlock =
    monthLuck && monthLuck.length > 0
      ? `
━━━━━━━━━━━━━━━━━━
월운(月運) — 한국 표준시 절입 기준, 프로그램이 계산한 실제 월건
━━━━━━━━━━━━━━━━━━

${monthLuck
  .map(
    (group) =>
      `[${group.year}년]\n${group.months
        .map(
          (item) =>
            `${group.year}년 ${item.month}월 (${item.term} ${item.startDate} ${item.startTime} ~ ${item.endDate} ${item.endTime} 전): ${item.ganZhi}${item.note ? ` — ${item.note}` : ""}`
        )
        .join("\n")}`
  )
  .join("\n\n")}

※ 위 표에 있는 달력 월·월건만 사용하세요. 위에 없는 연도·월의 월건(간지)은 절대 추측하거나 지어내지 마세요.
`
      : "";

  const calendarNote =
    inputCalendar === "lunar"
      ? `양력 ${solarDate ?? customer.birthDate} (입력: 음력 ${customer.birthDate}${isLeapMonth ? " 윤달" : ""})`
      : `${solarDate ?? customer.birthDate}`;

  const dstNote = dst?.applied
    ? `서머타임 보정: ${dst.note ?? ""} (표준시 ${dst.standardDate ?? ""} ${dst.standardTime ?? ""} 기준으로 원국·대운을 계산했습니다. 결과 안내에 이 사실을 자연스럽게 한 줄 덧붙이세요.)`
    : "";

  return `
${buildCommonStyle()}

━━━━━━━━━━━━━━━━━━
상품 정보
━━━━━━━━━━━━━━━━━━

상품명: ${productName}
상품 ID: ${productId}

━━━━━━━━━━━━━━━━━━
고객 기본 정보
━━━━━━━━━━━━━━━━━━

${customer.name ? `이름: ${customer.name}` : ""}
생년월일: ${calendarNote}
출생시간: ${
    customerTimeUnknown
      ? "모름 (태어난 시간 미입력 — 시주 제외, 연·월·일주 3기둥 기준으로 작성)"
      : customer.birthTime
  }
성별: ${customer.gender}
${dstNote}

━━━━━━━━━━━━━━━━━━
고객 사주 원국
━━━━━━━━━━━━━━━━━━

${JSON.stringify(fourPillars, null, 2)}
${
  customerTimeUnknown
    ? "(고객의 시주는 태어난 시간을 몰라 계산하지 않았습니다. 시주 간지를 추측하거나 지어내지 말고, 연주·월주·일주 3기둥과 오행만 근거로 작성하세요. 1번 섹션 첫머리에 태어난 시간을 몰라 시주를 제외한 3기둥 기준으로 정리한다는 점을 자연스럽게 밝히세요.)"
    : ""
}

━━━━━━━━━━━━━━━━━━
고객 십성(일간 기준 — 천간과 지지 지장간)
━━━━━━━━━━━━━━━━━━

${JSON.stringify(sipsin ?? "(미제공)", null, 2)}

※ stem은 천간의 십성(일주는 일간(나)), branch는 지지 지장간의 십성(본기부터), hiddenStems는 지장간 천간입니다. 위 십성 값을 그대로 사용하고 다시 계산하거나 바꾸지 마세요.

━━━━━━━━━━━━━━━━━━
고객 오행
━━━━━━━━━━━━━━━━━━

${JSON.stringify(fiveElements, null, 2)}
${
  elementAnalysis
    ? `
오행 비율·강약 분석: ${JSON.stringify(elementAnalysis, null, 2)}
※ strongest/weakest는 오행 개수 기준이며 동점이면 여러 개가 나옵니다. 동점일 때 하나만 임의로 고르거나, "보완 기운 = 가장 적은 오행"처럼 단정하지 마세요. 보완 기운은 원국 전체를 해석해 설명하세요.`
    : ""
}
${daYunBlock}
${yearLuckBlock}
${monthLuckBlock}
${
  partner
    ? `
━━━━━━━━━━━━━━━━━━
상대방 기본 정보
━━━━━━━━━━━━━━━━━━

${partner.name ? `이름: ${partner.name}` : ""}
생년월일: ${partner.birthDate}
출생시간: ${
      partnerTimeUnknown
        ? "모름 (태어난 시간 미입력 — 상대방 시주 제외, 3기둥 기준으로 작성)"
        : partner.birthTime
    }
성별: ${partner.gender}
`
    : ""
}

${compatibilityData}

━━━━━━━━━━━━━━━━━━
상품별 작성 지침
━━━━━━━━━━━━━━━━━━

${buildProductInstruction(productId)}

━━━━━━━━━━━━━━━━━━
최종 지침
━━━━━━━━━━━━━━━━━━

1. 이 리포트는 반드시 "1. 사주 원국(四柱 原局) 요약"으로 시작하세요.
   - 1번 섹션에는 ${
     customerTimeUnknown
       ? "연주·월주·일주 세 기둥(태어난 시간을 몰라 시주는 제외)의 간지와 오행"
       : "연주·월주·일주·시주 네 기둥의 간지와 오행"
   }, 오행 분포(목·화·토·금·수의 개수와 강약), 가장 강한 기운과 부족한 기운, 보완 기운과 일상에서 보완하는 방법, 원국을 한 문장으로 요약한 핵심 성향을 모두 담으세요.
   - 위에 제공된 계산된 사주 원국·오행 데이터를 그대로 근거로 사용하고, 간지나 오행을 바꾸거나 추측하지 마세요.
   - PDF 첫 페이지에는 원국 표가 자동으로 들어가므로, 본문 1번에서는 표 문법 대신 줄글로 정리하세요.
2. 2번 이후 섹션은 위 "상품별 작성 지침"의 번호와 제목을 그대로 따라 번호를 이어서 쓰세요.
   - 섹션을 합치거나 건너뛰지 말고, 지침에 있는 모든 섹션을 빠짐없이 작성하세요.
   - 각 섹션은 최소 4문단 이상으로 충분히 깊이 있게 작성하세요.
3. 모든 해석은 1번에서 정리한 사주 원국(간지·오행)을 기점으로 이어서 설명하세요.
   - 대운·세운·월별 흐름은 위에 제공된 대운·세운·월운 데이터만 근거로 설명하세요. 제공되지 않은 연도·월의 간지나 구체적인 사건을 추측하거나 지어내지 마세요.
   - 대운 나이는 startAge(세는나이)와 startAgeInternational(만 나이 근사)을 구분해 쓰고, 어느 기준인지 밝히세요.
   - 특정 연도·월의 사건을 단정하지 말고, 시기별 경향과 대비책·실천법으로 풀어주세요.${customerTimeUnknown ? "\n   - 이 고객은 태어난 시간을 몰라 시주가 없습니다. '네 기둥'이라는 표현 대신 '연·월·일주 3기둥(시주 제외)'으로 일관되게 쓰세요." : ""}
4. 페이지 수와 분량에 제한을 두지 마세요. ${spec.targetChars} 분량을 목표로, 중간에 생략하거나 "이하 생략" 같은 표현을 쓰지 마세요.
5. 사주 데이터에 없는 구체적인 사건을 실제 사실처럼 만들어내지 마세요.
6. 설명만 나열하지 말고, 후킹 → 성향 설명 → 실제 상황 예시 → 해석 → 현실적인 조언의 흐름을 적극적으로 사용하세요.
7. 읽는 사람이 "아, 그래서 내가 이런 식으로 행동했구나."라고 느낄 수 있는 결과를 만들어주세요.
8. 마지막 섹션은 기억에 남는 한 문장으로 마무리하세요.
9. 번호 제목 형식은 "1. 제목", "2. 제목"처럼 쓰고, Markdown(##, **, 표)과 이모지·장식용 특수기호(□, ✓, ★)는 사용하지 마세요.
10. 본문 안의 번호 목록(예: "1. 첫째" 같은 문장)은 섹션 제목으로 오인될 수 있으니, 섹션 제목은 번호와 제목만 한 줄로 적고 본문의 항목 나열은 "·"나 "- "를 사용하세요.
`;
}
