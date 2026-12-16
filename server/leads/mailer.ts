import { env } from "@/lib/env";

export type MailInput = { to: string | string[]; subject: string; text: string };
export type MailResult = { status: "sent" | "mock" | "failed" };

export async function sendMail(input: MailInput): Promise<MailResult> {
  const apiKey = env.AUTH_RESEND_KEY;
  const from = env.AUTH_EMAIL_FROM;
  if (!apiKey || !from || /example\.com/i.test(from)) return { status: "mock" };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: input.to, subject: input.subject, text: input.text }),
    });
    return { status: response.ok ? "sent" : "failed" };
  } catch {
    return { status: "failed" };
  }
}
