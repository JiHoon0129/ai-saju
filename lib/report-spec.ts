// 유료 사주 리포트의 구성과 자동 검증 기준.
// AI 프롬프트(lib/analysis-prompt.ts)와 검증(lib/report-validation.ts)이 같은 기준을 사용합니다.
// 이 파일에는 서버 전용 코드가 없습니다.

export type ReportSectionSpec = {
  title: string;
  // 검증 시 해당 섹션의 제목(heading)에 아래 키워드 중 하나 이상이 있어야 합니다.
  match: string[];
  // 프롬프트에서 이 섹션에 대해 요구할 내용.
  guide: string;
};

export type ReportSpec = {
  label: string;
  // 프롬프트에서 요구하는 목표 분량 문구
  targetChars: string;
  // 자동 검증에서 요구하는 최소 글자 수(공백 제외)
  minChars: number;
  // 첫 번째 고정 섹션(원국) 뒤에 이어지는 상품별 섹션
  sections: ReportSectionSpec[];
};

// 모든 유료 리포트가 공통으로 시작하는 첫 섹션.
export const ORIGIN_SECTION: ReportSectionSpec = {
  title: "사주 원국(四柱 原局) 요약",
  match: ["원국"],
  guide:
    "고객의 사주 원국을 리포트의 기점으로 정리합니다. 연주·월주·일주·시주 네 기둥의 간지와 각 글자의 오행, 오행 분포(목·화·토·금·수의 개수와 강약), 가장 강한 기운과 부족한 기운, 이 사주에 필요한 보완 기운과 일상에서 보완하는 방법, 원국을 한 문장으로 요약한 핵심 성향을 반드시 담으세요.",
};

const DETAIL_SECTIONS: ReportSectionSpec[] = [
  { title: "이 사주의 첫인상", match: ["첫인상"], guide: "원국을 처음 봤을 때 느껴지는 인상과 분위기를 풀어주세요." },
  { title: "핵심 성향", match: ["핵심 성향", "성향"], guide: "일간과 원국의 구성을 근거로 타고난 성향을 설명하세요." },
  { title: "오행 특징과 보완 기운", match: ["오행"], guide: "오행의 강약이 성격과 생활에 어떻게 나타나는지, 부족한 기운을 어떻게 보완할지 설명하세요." },
  { title: "강점과 매력", match: ["강점"], guide: "타고난 강점과 사람을 끄는 매력을 구체적으로 설명하세요." },
  { title: "약점과 주의점", match: ["약점", "주의"], guide: "조심하면 좋은 약점과 습관을 불안을 키우지 않는 말투로 설명하세요." },
  { title: "인간관계", match: ["인간관계"], guide: "가족·친구·동료 사이에서 나타나는 패턴과 잘 지내는 방법을 설명하세요." },
  { title: "연애 성향", match: ["연애"], guide: "연애할 때의 모습과 관계에서 중요한 점을 설명하세요." },
  { title: "직업 성향", match: ["직업"], guide: "일하는 방식과 잘 맞는 업무 환경을 설명하세요." },
  { title: "재물 성향", match: ["재물"], guide: "돈을 버는 방식과 소비 습관을 설명하세요." },
  { title: "실제 생활에서 나타날 수 있는 모습", match: ["실제 생활", "생활"], guide: "일상의 구체적인 상황 예시를 2개 이상 넣으세요." },
  { title: "대운·세운·월별 흐름", match: ["대운", "세운", "흐름"], guide: "제공된 대운 데이터와 세운·월별 흐름을 원국에 비추어 설명하세요." },
  { title: "실천 가이드", match: ["실천"], guide: "오늘부터 해볼 수 있는 현실적인 실천 방법을 설명하세요." },
  { title: "가장 중요한 조언", match: ["조언"], guide: "이 사주에게 가장 중요한 조언 한 가지를 깊이 있게 풀어주세요." },
  { title: "한 줄 총평", match: ["총평"], guide: "기억에 남는 한 문장으로 마무리하세요." },
];

export const REPORT_SPECS: Record<string, ReportSpec> = {
  love: {
    label: "연애운 분석",
    targetChars: "최소 5,500자 이상",
    minChars: 2500,
    sections: [
      { title: "연애 첫인상", match: ["첫인상"], guide: "원국에서 드러나는 연애할 때의 첫인상을 설명하세요." },
      { title: "사랑할 때의 모습", match: ["사랑할 때"], guide: "좋아하는 사람 앞에서 보이는 모습과 애정 표현 방식을 설명하세요." },
      { title: "끌리는 사람의 특징", match: ["끌리는"], guide: "어떤 사람에게 끌리는지, 왜 그런지 원국과 연결해 설명하세요." },
      { title: "관계에서의 강점", match: ["강점"], guide: "연애에서 발휘되는 강점을 구체적으로 설명하세요." },
      { title: "갈등이 생길 수 있는 포인트", match: ["갈등"], guide: "관계에서 부딪힐 수 있는 지점과 그 이유를 설명하세요." },
      { title: "실제 연애 상황 예시", match: ["상황 예시", "예시"], guide: "실제 연애 상황 예시를 최소 2개 넣으세요." },
      { title: "시기별 연애·인연 흐름", match: ["흐름", "시기"], guide: "제공된 대운 데이터와 세운·월별 흐름을 바탕으로 연애·인연의 시기별 경향과 대비책을 설명하세요." },
      { title: "연애에서 기억하면 좋은 실천 포인트", match: ["실천"], guide: "연애에서 기억하면 좋은 실천 방법을 구체적으로 설명하세요." },
      { title: "한 줄 총평", match: ["총평"], guide: "연애운을 한 문장으로 정리하세요." },
    ],
  },
  "money-job": {
    label: "재물·직업운 분석",
    targetChars: "최소 5,500자 이상",
    minChars: 2500,
    sections: [
      { title: "돈을 대하는 기본 성향", match: ["기본 성향", "돈을 대하는"], guide: "원국을 근거로 돈을 대하는 기본 성향을 설명하세요." },
      { title: "돈을 버는 방식의 강점", match: ["버는", "강점"], guide: "돈을 버는 데 강한 부분을 구체적으로 설명하세요." },
      { title: "소비에서 주의할 점", match: ["소비"], guide: "소비 습관에서 조심하면 좋은 점을 설명하세요." },
      { title: "직업적 강점", match: ["직업적"], guide: "일에서 발휘되는 강점을 설명하세요." },
      { title: "잘 맞는 업무 환경", match: ["업무 환경", "환경"], guide: "잘 맞는 업무 환경과 조직 형태를 설명하세요." },
      { title: "조직생활에서 나타날 수 있는 모습", match: ["조직"], guide: "조직생활에서 나타날 수 있는 모습과 처세를 설명하세요." },
      { title: "실제 직장·업무 상황 예시", match: ["상황 예시", "예시"], guide: "실제 직장·업무 상황 예시를 최소 2개 넣으세요." },
      { title: "시기별 재물·직업 흐름", match: ["흐름", "시기"], guide: "제공된 대운 데이터와 세운·월별 흐름을 바탕으로 재물·직업의 시기별 경향과 대비책을 설명하세요." },
      { title: "강점을 활용하는 실천 가이드", match: ["실천"], guide: "강점을 활용하는 현실적인 실천 방법을 설명하세요." },
      { title: "한 줄 총평", match: ["총평"], guide: "재물·직업운을 한 문장으로 정리하세요." },
    ],
  },
  detail: {
    label: "상세 사주 분석",
    targetChars: "최소 6,500자 이상",
    minChars: 3000,
    sections: DETAIL_SECTIONS,
  },
  compatibility: {
    label: "궁합 분석",
    targetChars: "최소 6,500자 이상",
    minChars: 3000,
    sections: [
      { title: "두 사람의 원국 비교", match: ["비교", "원국 비교"], guide: "고객과 상대방의 원국·오행을 실제로 비교해 첫 번째 차이를 설명하세요." },
      { title: "서로 잘 맞는 부분", match: ["잘 맞는"], guide: "두 사람이 서로 잘 맞는 부분을 원국을 근거로 설명하세요." },
      { title: "서로에게 끌릴 수 있는 부분", match: ["끌릴"], guide: "서로에게 끌릴 수 있는 이유를 설명하세요." },
      { title: "갈등이 생길 수 있는 부분", match: ["갈등"], guide: "갈등이 생길 수 있는 부분과 그 이유를 설명하세요." },
      { title: "감정 표현 방식의 차이", match: ["감정"], guide: "두 사람의 감정 표현 방식 차이를 비교하세요." },
      { title: "대화 방식의 차이", match: ["대화"], guide: "두 사람의 대화 방식 차이와 맞춰가는 방법을 설명하세요." },
      { title: "실제 관계 상황 예시", match: ["상황 예시", "예시"], guide: "실제 관계 상황 예시를 최소 2개 넣으세요." },
      { title: "시기별 관계 흐름", match: ["흐름", "시기"], guide: "제공된 대운 데이터와 세운·월별 흐름을 바탕으로 두 사람 관계의 시기별 경향을 설명하세요." },
      { title: "서로에게 필요한 배려", match: ["배려"], guide: "서로에게 필요한 배려를 구체적으로 설명하세요." },
      { title: "관계를 오래 유지하기 위한 실천 가이드", match: ["실천"], guide: "관계를 오래 유지하기 위한 실천 방법을 설명하세요." },
      { title: "한 줄 총평", match: ["총평"], guide: "궁합을 한 문장으로 정리하세요." },
    ],
  },
  comprehensive: {
    label: "종합 사주 분석",
    targetChars: "최소 8,000자 이상",
    minChars: 4000,
    sections: [
      { title: "이 사람을 한 문장으로 표현한다면", match: ["한 문장"], guide: "원국을 근거로 이 사람을 한 문장으로 표현해 보세요." },
      { title: "핵심 성향", match: ["핵심 성향", "성향"], guide: "타고난 핵심 성향을 깊이 있게 설명하세요." },
      { title: "오행 특징과 보완 기운", match: ["오행"], guide: "오행의 강약과 보완 기운을 설명하세요." },
      { title: "강점과 매력", match: ["강점"], guide: "강점과 매력을 구체적으로 설명하세요." },
      { title: "약점과 주의점", match: ["약점", "주의"], guide: "약점과 주의점을 균형 있게 설명하세요." },
      { title: "인간관계", match: ["인간관계"], guide: "인간관계 패턴과 처세를 설명하세요." },
      { title: "연애", match: ["연애"], guide: "연애 성향과 관계 패턴을 설명하세요." },
      { title: "재물", match: ["재물"], guide: "재물을 버는 방식과 소비 습관을 설명하세요." },
      { title: "직업", match: ["직업"], guide: "직업 성향과 잘 맞는 업무 환경을 설명하세요." },
      { title: "실제 생활 속 모습", match: ["실제 생활", "생활"], guide: "일상의 구체적인 상황 예시를 2개 이상 넣으세요." },
      { title: "대운·세운·월별 흐름", match: ["대운", "세운", "흐름"], guide: "제공된 대운 데이터와 세운·월별 흐름을 원국에 비추어 설명하세요." },
      { title: "월별 실천 가이드", match: ["실천 가이드", "월별 실천"], guide: "올해와 내년의 월별 흐름에 맞춘 실천 방법을 정리하세요." },
      { title: "앞으로 강점을 활용하는 방법", match: ["활용"], guide: "앞으로 강점을 살릴 수 있는 방법을 설명하세요." },
      { title: "가장 기억해야 할 한 가지", match: ["기억"], guide: "가장 기억해야 할 한 가지를 깊이 있게 풀어주세요." },
      { title: "최종 총평", match: ["총평"], guide: "전체를 아우르는 최종 총평으로 마무리하세요." },
    ],
  },
};

const GENERIC_SPEC: ReportSpec = {
  label: "사주 분석",
  targetChars: "최소 4,000자 이상",
  minChars: 2000,
  sections: [
    { title: "핵심 성향", match: ["성향"], guide: "원국을 근거로 핵심 성향을 설명하세요." },
    { title: "오행 특징과 보완 기운", match: ["오행"], guide: "오행의 강약과 보완 기운을 설명하세요." },
    { title: "강점과 주의점", match: ["강점", "주의"], guide: "강점과 주의점을 설명하세요." },
    { title: "대운·세운·월별 흐름", match: ["대운", "세운", "흐름"], guide: "제공된 대운 데이터와 세운·월별 흐름을 설명하세요." },
    { title: "실천 가이드", match: ["실천"], guide: "실천 방법을 설명하세요." },
    { title: "한 줄 총평", match: ["총평"], guide: "한 문장으로 정리하세요." },
  ],
};

export function getReportSpec(productId: string): ReportSpec {
  return REPORT_SPECS[productId] ?? GENERIC_SPEC;
}

export function getFullSectionList(productId: string): ReportSectionSpec[] {
  return [ORIGIN_SECTION, ...getReportSpec(productId).sections];
}

// 유료 리포트 생성 시 충분한 분량을 확보하기 위한 출력 토큰 상한.
export const REPORT_MAX_OUTPUT_TOKENS = 16000;
