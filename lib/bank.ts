export type BankInfo = {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
};

// 계좌이체(무통장입금) 안내에 사용하는 계좌 정보.
// NEXT_PUBLIC_BANK_* 환경변수가 없으면 아래 기본 계좌로 안내합니다.
export const DEFAULT_BANK_INFO: BankInfo = {
  bankName: "우체국",
  accountNumber: "110017173594",
  accountHolder: "최지훈",
};

function cleanEnv(value: string | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

export function getBankInfo(): BankInfo {
  return {
    bankName: cleanEnv(process.env.NEXT_PUBLIC_BANK_NAME) || DEFAULT_BANK_INFO.bankName,
    accountNumber:
      cleanEnv(process.env.NEXT_PUBLIC_BANK_ACCOUNT) || DEFAULT_BANK_INFO.accountNumber,
    accountHolder:
      cleanEnv(process.env.NEXT_PUBLIC_BANK_HOLDER) || DEFAULT_BANK_INFO.accountHolder,
  };
}

export function formatBankAccount(accountNumber: string) {
  // 우체국 110017173594 -> 1100-1717-3594 처럼 읽기 쉽게 표시
  const digits = accountNumber.replace(/[^0-9]/g, "");
  if (digits.length === 12) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 14) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8, 12)}-${digits.slice(12)}`;
  }
  return accountNumber;
}
