// 한국 음력(KASI) 변환·시간 모름(3기둥)·리포트 검증 회귀 테스트.
// 실행: npm run test:lunar
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const root = process.cwd();
const outDir = path.join(root, "node_modules", ".cache", "verify-lunar");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const file of ["lib/saju-calc.ts", "lib/report-spec.ts", "lib/report-validation.ts"]) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
    fileName: file,
  });
  fs.writeFileSync(path.join(outDir, path.basename(file, ".ts") + ".js"), outputText);
}

const require = createRequire(import.meta.url);
const { calculateSaju, resolveBirthDate, calculateDaYun } = require(
  path.join(outDir, "saju-calc.js")
);
const { validateSajuReport } = require(path.join(outDir, "report-validation.js"));
const { getFullSectionList } = require(path.join(outDir, "report-spec.js"));

let failed = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` (actual ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)})`}`);
  if (!ok) failed += 1;
}
function lunar(date, isLeapMonth = false) {
  return resolveBirthDate(date, { calendarType: "lunar", isLeapMonth })?.solarDate ?? null;
}

// 1) KASI 한국 음력 기준 회귀 날짜
check("음력 2027-01-01 → 양력 2027-02-07 (설날)", lunar("2027-01-01"), "2027-02-07");
check("음력 2012 윤3월 15일 → 2012-05-05", lunar("2012-03-15", true), "2012-05-05");
check("음력 2017 윤5월 15일 → 2017-07-08", lunar("2017-05-15", true), "2017-07-08");
check("음력 1990-05-12 → 1990-06-04", lunar("1990-05-12"), "1990-06-04");
check("2012 평3월 15일은 윤3월과 다른 날짜", lunar("2012-03-15", false) !== "2012-05-05", true);
check("없는 윤달(2023 윤3월)은 null", lunar("2023-03-22", true), null);
check("없는 음력 날짜(2024 음1월 30일)는 null", lunar("2024-01-30"), null);
check("없는 양력 날짜(2023-02-30)는 null", resolveBirthDate("2023-02-30"), null);

// 2) 음력 변환 결과가 같은 양력 날짜와 같은 원국을 만드는지
const lunarSaju = calculateSaju("2027-01-01", "12:00", "남성", {
  calendarType: "lunar",
});
const solarSaju = calculateSaju("2027-02-07", "12:00", "남성");
check("음력 원국의 양력 변환일", lunarSaju?.solarDate, "2027-02-07");
check("음력 2027-01-01 원국 = 양력 2027-02-07 원국", lunarSaju?.fourPillars, solarSaju?.fourPillars);
check("음력 2027-01-01 오행 = 양력 2027-02-07 오행", lunarSaju?.fiveElements, solarSaju?.fiveElements);

// 3) 태어난 시간 모름 (3기둥·6글자)
const unknown = calculateSaju("1990-06-04", "", "남성", { timeUnknown: true });
check("시간 모름 시주 비움", unknown?.fourPillars.time, "");
check("시간 모름 시주 제외 6글자 오행 합계", Object.values(unknown?.fiveElements ?? {}).reduce((a, b) => a + b, 0), 6);
check("시간 모름 년/월/일주는 시간 있는 계산과 동일", [unknown?.fourPillars.year, unknown?.fourPillars.month, unknown?.fourPillars.day], ["庚午", "辛巳", "庚子"]);
const storedUnknown = calculateSaju("1990-06-04", "모름", "남성");
check("저장된 '모름'도 시간 모름으로 처리", storedUnknown?.fourPillars, unknown?.fourPillars);
check("시간 모름 대운 계산", Boolean(calculateDaYun("1990-06-04", "모름", "남성")?.items.length), true);

// 4) 시간 모름 리포트 검증(시주 검사) 통과 여부
const filler = "이 사주는 차분하고 꾸준한 성향을 보여주며 일상에서 균형을 찾는 것이 중요합니다. ".repeat(120);
const sections = getFullSectionList("love");
const body = sections
  .map((section, index) => `${index + 1}. ${section.title}\n${filler}`)
  .join("\n\n");
const baseText = `${body}\n연주·월주·일주 3기둥 기준이며, 태어난 시간을 몰라 시주는 제외했습니다. 오행과 보완 기운을 함께 살펴봅니다.`;
const noTimeWordText = baseText.replace(/시주/g, "시간칸");
const withUnknown = validateSajuReport({ text: baseText, productId: "love", timeUnknown: true });
const withoutUnknown = validateSajuReport({ text: noTimeWordText, productId: "love", timeUnknown: false });
const unknownNoTimeWord = validateSajuReport({ text: noTimeWordText, productId: "love", timeUnknown: true });
check("시간 모름 리포트는 시주 검사 통과", withUnknown.issues.some((i) => i.includes("원국 섹션에 필요한 내용")), false);
check("시간 모름 아닌 리포트는 시주 없으면 검사 실패", withoutUnknown.issues.some((i) => i.includes("시주")), true);
check("시간 모름 리포트는 3기둥 안내만 있어도 통과", unknownNoTimeWord.issues.some((i) => i.includes("원국 섹션에 필요한 내용")), false);

fs.rmSync(outDir, { recursive: true, force: true });

if (failed > 0) {
  console.error(`\n${failed}개 테스트 실패`);
  process.exit(1);
}
console.log("\n모든 음력/시간 모름 회귀 테스트 통과");
