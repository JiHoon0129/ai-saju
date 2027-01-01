// 공개 화면용 이름 마스킹 (서버·클라이언트 공용, 외부 의존 없음)
// 첫 글자만 남기고 나머지는 * 로 가립니다. (최지훈 → 최**, 김민 → 김*, 1글자 → *)
export function maskNameFirst(name: string): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "*";

  const chars = Array.from(trimmed);
  if (chars.length <= 1) return "*";

  return `${chars[0]}${"*".repeat(chars.length - 1)}`;
}
