import "server-only";

import nodemailer from "nodemailer";

// 이메일 발송 설정은 표준 환경변수로 합니다.
// - SMTP 우선: SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS (+ SMTP_FROM 또는 MAIL_FROM)
// - Resend 대체(fallback): RESEND_API_KEY (+ MAIL_FROM 또는 RESEND_FROM)
// 어느 쪽도 설정되지 않으면 sendMail은 예외를 던지지 않고
// status: "smtp_not_configured"를 돌려줍니다.
// (운영 환경에 RESEND_API_KEY가 남아 있어도 SMTP가 설정돼 있으면 SMTP를 먼저 사용합니다.)

export type MailProvider = "resend" | "smtp";

export type MailAttachment = {
  filename: string;
  content: Buffer | Uint8Array;
  contentType?: string;
};

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: MailAttachment[];
  replyTo?: string;
};

export type MailResult = {
  ok: boolean;
  status: "sent" | "smtp_not_configured" | "failed";
  provider?: MailProvider;
  messageId?: string;
  from?: string;
  error?: string;
};

type MailConfig =
  | {
      configured: true;
      provider: "resend";
      from: string;
      resendKey: string;
    }
  | {
      configured: true;
      provider: "smtp";
      from: string;
      host: string;
      port: number;
      user: string;
      pass: string;
    }
  | {
      configured: false;
      provider: null;
      from: string;
    };

function env(name: string) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string) {
  return EMAIL_RE.test(String(value ?? "").trim());
}

export function getMailConfig(): MailConfig {
  const from =
    env("MAIL_FROM") || env("SMTP_FROM") || env("RESEND_FROM") || "";

  // SMTP 환경변수(SMTP_HOST·SMTP_USER·SMTP_PASS)가 모두 있으면 SMTP를 우선 사용합니다.
  // RESEND_API_KEY는 SMTP가 없을 때만 쓰는 fallback으로 보존합니다.
  const host = env("SMTP_HOST");
  const user = env("SMTP_USER");
  const pass = env("SMTP_PASS");

  if (host && user && pass) {
    const parsedPort = Number(env("SMTP_PORT") || "587");
    const port =
      Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
        ? parsedPort
        : 587;

    return {
      configured: true,
      provider: "smtp",
      host,
      port,
      user,
      pass,
      from: from || user,
    };
  }

  const resendKey = env("RESEND_API_KEY");
  if (resendKey) {
    return {
      configured: true,
      provider: "resend",
      resendKey,
      from: from || "다온사주 <onboarding@resend.dev>",
    };
  }

  return { configured: false, provider: null, from };
}

export function isMailConfigured() {
  return getMailConfig().configured;
}

export function getMailProvider(): MailProvider | null {
  return getMailConfig().provider;
}

function toBase64(content: Buffer | Uint8Array) {
  return Buffer.from(content).toString("base64");
}

async function sendViaResend(
  config: Extract<MailConfig, { provider: "resend" }>,
  message: MailMessage
): Promise<MailResult> {
  const body: Record<string, unknown> = {
    from: config.from,
    to: [message.to],
    subject: message.subject,
    text: message.text,
  };

  if (message.html) body.html = message.html;
  if (message.replyTo) body.reply_to = message.replyTo;

  if (message.attachments && message.attachments.length > 0) {
    body.attachments = message.attachments.map((attachment) => ({
      filename: attachment.filename,
      content: toBase64(attachment.content),
      ...(attachment.contentType
        ? { content_type: attachment.contentType }
        : {}),
    }));
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });

  const data = (await response.json().catch(() => ({}))) as {
    id?: unknown;
    message?: unknown;
    error?: unknown;
  };

  if (!response.ok) {
    const detail =
      typeof data?.message === "string"
        ? data.message
        : typeof data?.error === "string"
          ? data.error
          : `Resend 오류 (${response.status})`;

    return {
      ok: false,
      status: "failed",
      provider: "resend",
      from: config.from,
      error: detail,
    };
  }

  return {
    ok: true,
    status: "sent",
    provider: "resend",
    from: config.from,
    messageId: typeof data?.id === "string" ? data.id : undefined,
  };
}

async function sendViaSmtp(
  config: Extract<MailConfig, { provider: "smtp" }>,
  message: MailMessage
): Promise<MailResult> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 25000,
  });

  const info = await transporter.sendMail({
    from: config.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    ...(message.html ? { html: message.html } : {}),
    ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    attachments: message.attachments?.map((attachment) => ({
      filename: attachment.filename,
      content: Buffer.from(attachment.content),
      contentType: attachment.contentType,
    })),
  });

  return {
    ok: true,
    status: "sent",
    provider: "smtp",
    from: config.from,
    messageId: info.messageId,
  };
}

/**
 * 메일을 보냅니다. 발송 설정이 없거나 발송에 실패해도 예외를 던지지 않고
 * 결과 객체(status: sent | smtp_not_configured | failed)로 돌려줍니다.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  const config = getMailConfig();

  if (!config.configured) {
    return {
      ok: false,
      status: "smtp_not_configured",
      error:
        "이메일 발송 설정이 없습니다. SMTP_HOST·SMTP_USER·SMTP_PASS 또는 RESEND_API_KEY 환경변수를 설정해 주세요.",
    };
  }

  if (!isValidEmail(message.to)) {
    return {
      ok: false,
      status: "failed",
      provider: config.provider,
      from: config.from,
      error: "수신자 이메일 형식이 올바르지 않습니다.",
    };
  }

  try {
    if (config.provider === "resend") {
      return await sendViaResend(config, message);
    }
    return await sendViaSmtp(config, message);
  } catch (error) {
    console.error("mail send error", error);
    return {
      ok: false,
      status: "failed",
      provider: config.provider,
      from: config.from,
      error: error instanceof Error ? error.message : "메일 발송에 실패했습니다.",
    };
  }
}
