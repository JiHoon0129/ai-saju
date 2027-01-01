import "server-only";

import { randomBytes } from "node:crypto";
import { listJson, writeJson } from "@/lib/store";

/**
 * 관리자 감사 로그.
 * 밴/정지 해제·회원 탈퇴·문의 삭제·답변·주문 상태 변경 등 중요 관리 작업을 기록합니다.
 */

export const AUDIT_PREFIX = "audit";

export type AuditAction =
  | "member.ban"
  | "member.unban"
  | "member.withdraw"
  | "inquiry.answer"
  | "inquiry.status"
  | "inquiry.delete"
  | "order.status"
  | "order.delete"
  | "order.extend_download";

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "member.ban": "회원 영구 정지",
  "member.unban": "회원 정지 해제",
  "member.withdraw": "회원 탈퇴·개인정보 파기",
  "inquiry.answer": "문의 답변 작성·수정",
  "inquiry.status": "문의 상태 변경",
  "inquiry.delete": "문의 삭제",
  "order.status": "주문 상태 변경",
  "order.delete": "주문 삭제",
  "order.extend_download": "PDF 다운로드 기한 연장",
};

export type AuditEntry = {
  id: string;
  action: string;
  actionLabel?: string;
  target: string;
  targetType?: string;
  reason: string;
  detail?: string;
  at: string;
};

function auditKey(id: string) {
  return `${AUDIT_PREFIX}/${id}`;
}

export async function appendAudit(input: {
  action: AuditAction;
  target: string;
  targetType?: string;
  reason?: string;
  detail?: string;
}): Promise<AuditEntry | null> {
  const now = new Date();
  const id = `AUD-${now.getTime()}-${randomBytes(3).toString("hex").toUpperCase()}`;

  const entry: AuditEntry = {
    id,
    action: input.action,
    actionLabel: AUDIT_ACTION_LABELS[input.action] || input.action,
    target: (input.target || "").slice(0, 200),
    targetType: input.targetType,
    reason: (input.reason || "").slice(0, 300),
    detail: (input.detail || "").slice(0, 500),
    at: now.toISOString(),
  };

  const ok = await writeJson(auditKey(id), entry);
  return ok ? entry : null;
}

export async function listAudit(limit = 50): Promise<AuditEntry[]> {
  const items = await listJson<AuditEntry>(AUDIT_PREFIX);

  return items
    .map((item) => item.value)
    .filter((entry): entry is AuditEntry => Boolean(entry?.id && entry?.at))
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, Math.max(1, Math.min(200, limit)));
}
