import OpenAI from "openai";

export const DEFAULT_OPENAI_MODEL = "gpt-6-luna";

let client: OpenAI | null = null;

export function isOpenAIConfigured() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function getOpenAIModel() {
  return process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
}

/**
 * OpenAI 클라이언트를 요청 시점에 만듭니다(lazy init).
 * 모듈 최상단에서 new OpenAI()를 호출하면 OPENAI_API_KEY가 없는 환경에서
 * 빌드(page data 수집) 단계에 실패하므로, 실제 요청이 들어올 때 생성합니다.
 */
export function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY가 설정되지 않았습니다.");
  }

  if (!client) {
    client = new OpenAI({ apiKey });
  }

  return client;
}
