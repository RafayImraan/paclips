import type { Metadata } from "next";
import { signIn } from "@/auth";
import { env } from "@/lib/env";
import { z } from "zod";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ShieldCheck } from "lucide-react";

const emailSchema = z.email();
const googleEnabled = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
const emailEnabled = Boolean(env.AUTH_RESEND_KEY);

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your PACLIPS creator or brand account.",
  robots: { index: false, follow: false },
};

function safeNext(value: FormDataEntryValue | string | undefined) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) return "/dashboard";
  return value;
}

async function signInWithGoogle(formData: FormData) {
  "use server";
  await signIn("google", { redirectTo: safeNext(formData.get("next") ?? formData.get("callbackUrl") ?? undefined) });
}

async function sendMagicLink(formData: FormData) {
  "use server";
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) redirect("/login?error=email");
  await signIn("resend", { email: parsed.data, redirectTo: safeNext(formData.get("next") ?? formData.get("callbackUrl") ?? undefined) });
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; callbackUrl?: string }>;
}) {
  const { error, next, callbackUrl } = await searchParams;
  const returnTo = safeNext(next ?? callbackUrl);

  return (
    <main className="ed-split-layout">
      <section className="ed-split-left">
        <div>
          <Link href="/" className="ed-label" style={{ color: "rgba(255,255,255,0.65)", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeft size={14} /> Home
          </Link>
          <span className="ed-label" style={{ display: "block", marginTop: 28, color: "var(--yellow)" }}>ACCOUNT ACCESS</span>
          <h1>
            Welcome <span className="serif-italic" style={{ color: "var(--yellow)" }}>back.</span>
          </h1>
          <p>Sign in to open briefs, submit live post URLs, check QA decisions, and track your pool rank.</p>
        </div>
        <div className="ed-process-specs ed-split-specs">
          <div><small>Qualification</small><strong>See campaign brief</strong></div>
          <div><small>Review target</small><strong>See campaign brief</strong></div>
        </div>
      </section>

      <section className="ed-split-right">
        <div className="ed-form-box">
          <div>
            <span className="ed-label">SIGN IN</span>
            <h2 style={{ marginTop: 8, fontSize: 32, fontWeight: 900 }}>Enter your workspace</h2>
          </div>

          {error === "email" && <p className="inquiry-error" role="alert">Enter a valid email address to continue.</p>}

          {googleEnabled && (
            <form action={signInWithGoogle}>
              <input type="hidden" name="next" value={returnTo} />
              <button className="ed-btn ed-btn-ink" style={{ width: "100%" }} type="submit">
                Continue with Google <ArrowUpRight aria-hidden="true" />
              </button>
            </form>
          )}

          {emailEnabled && (
            <form action={sendMagicLink} className="inquiry-form">
              <input type="hidden" name="next" value={returnTo} />
              <label className="ed-field">
                <span>Email address</span>
                <input id="login-email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
              </label>
              <button className="ed-btn ed-btn-cobalt" style={{ width: "100%" }} type="submit">
                Email me a sign-in link <ArrowUpRight aria-hidden="true" />
              </button>
            </form>
          )}

          {!googleEnabled && !emailEnabled && (
            <div className="ed-notice">
              <strong style={{ display: "block", color: "var(--ink)", marginBottom: 4 }}>Auth provider not configured in local preview</strong>
              Set <code>AUTH_GOOGLE_ID/SECRET</code> or <code>AUTH_RESEND_KEY</code> in <code>.env.local</code> to enable live sign-in.
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--ink-muted)" }}>
            <ShieldCheck size={15} color="var(--green)" />
            <span>First creator sign-in creates your profile automatically.</span>
          </div>

          <p style={{ fontSize: 14, color: "var(--ink-2)" }}>
            New here?{" "}
            <Link className="ed-text-link" href={`/signup?next=${encodeURIComponent(returnTo)}`}>Choose how to join</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
