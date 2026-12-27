import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { signupBrand } from "./actions";

export const metadata: Metadata = {
  title: "Brand Signup — PACLIPS",
  description: "Register your brand to launch paid clipping and UGC campaigns on PACLIPS.",
  robots: { index: false, follow: false },
};

function safeNext(value: string | string[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value;
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//") || v.includes("\\") || v.includes("://")) return "/login";
  return v;
}

export default async function BrandSignupPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; registered?: string }> }) {
  const { next, error, registered } = await searchParams;
  const returnTo = safeNext(next);

  const googleEnabled = typeof process.env.AUTH_GOOGLE_ID === "string" && process.env.AUTH_GOOGLE_ID.length > 0;
  const emailEnabled = typeof process.env.AUTH_RESEND_KEY === "string" && process.env.AUTH_RESEND_KEY.length > 0;
  const authConfigured = googleEnabled || emailEnabled;

  return (
    <main className="ed-split-layout">
      <section className="ed-split-left">
        <div>
          <Link href="/" className="ed-label" style={{ color: "rgba(255,255,255,0.65)", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeft size={14} /> Home
          </Link>
          <span className="ed-label" style={{ display: "block", marginTop: 28, color: "var(--yellow)" }}>BRAND ACCESS</span>
          <h1>
            Launch your <span className="serif-italic" style={{ color: "var(--yellow)" }}>first brief.</span>
          </h1>
          <p>Register your brand, submit campaign details, and wait for PACLIPS team approval before going live.</p>
        </div>
        <div className="ed-process-specs ed-split-specs">
          <div><small>Step 1</small><strong>Register brand</strong></div>
          <div><small>Step 2</small><strong>Team verification</strong></div>
          <div><small>Step 3</small><strong>Create campaigns</strong></div>
        </div>
      </section>

      <section className="ed-split-right">
        <div className="ed-form-box">
          <div>
            <span className="ed-label">BRAND REGISTRATION</span>
            <h2 style={{ marginTop: 8, fontSize: 32, fontWeight: 900 }}>Create brand account</h2>
          </div>

          {!authConfigured && (
            <div className="ed-notice" style={{ marginBottom: 20 }}>
              Auth provider is not configured in this preview. Brand accounts are created but cannot sign in until an admin enables Google OAuth or email magic-link sign-in.
            </div>
          )}

          {error && <p className="inquiry-error" role="alert">{error}</p>}

          {registered && (
            <p className="creator-action-success" role="status">
              Brand account created. It will be active after PACLIPS team review.
            </p>
          )}

          <form action={signupBrand} className="inquiry-form">
            <label className="ed-field">
              <span>Email address</span>
              <input id="brand-email" name="email" type="email" autoComplete="email" required placeholder="you@brand.com" />
            </label>

            <label className="ed-field">
              <span>Brand name</span>
              <input id="brand-name" name="brandName" type="text" autoComplete="off" required placeholder="Samsung" />
            </label>

            <label className="ed-field">
              <span>Brand slug</span>
              <input id="brand-slug" name="brandSlug" type="text" autoComplete="off" required placeholder="samsung" />
              <small style={{ color: "var(--ink-muted)" }}>Used in your campaign URLs (e.g., pacli.ps/brand/samsung)</small>
            </label>

            <label className="ed-field">
              <span>Website (HTTPS)</span>
              <input id="brand-website" name="website" type="url" autoComplete="off" required placeholder="https://samsung.com" />
            </label>

            <button className="ed-btn ed-btn-cobalt" style={{ width: "100%" }} type="submit">
              Register brand <ArrowUpRight aria-hidden="true" />
            </button>

            <p style={{ marginTop: 16, fontSize: 14, color: "var(--ink-2)" }}>
              Already registered?{" "}
              <Link className="ed-text-link" href={`/login?next=${encodeURIComponent(returnTo)}`}>Sign in</Link>.
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
