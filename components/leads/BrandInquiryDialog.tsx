"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

const budgetOptions = [
  ["25k-50k", "PKR 25,000 – 50,000"],
  ["50k-150k", "PKR 50,000 – 150,000"],
  ["150k-500k", "PKR 150,000 – 500,000"],
  ["500k-plus", "PKR 500,000+"],
  ["not-sure", "Not sure yet"],
] as const;

export function BrandInquiryTrigger({ className, children, style, onClick, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { "data-magnetic"?: boolean | string }) {
  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={(e) => {
        onClick?.(e);
        window.dispatchEvent(new Event("paclips:open-brand-inquiry"));
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function BrandInquiryDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const open = () => {
      setFeedback(null);
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
    };
    window.addEventListener("paclips:open-brand-inquiry", open);
    document.documentElement.dataset.brandInquiryReady = "true";
    return () => {
      window.removeEventListener("paclips:open-brand-inquiry", open);
      delete document.documentElement.dataset.brandInquiryReady;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setFeedback(null);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) {
        setFeedback({ kind: "error", text: result.error ?? "We couldn’t send your inquiry. Please try again." });
        return;
      }
      setFeedback({ kind: "success", text: result.message ?? "Your inquiry is with the PACLIPS team." });
      formElement.reset();
    } catch {
      setFeedback({ kind: "error", text: "We couldn’t reach the PACLIPS team. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} className="brand-inquiry-dialog" aria-labelledby="brand-inquiry-title" onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <div className="inquiry-dialog-shell">
        <div className="inquiry-dialog-head">
          <div>
            <span className="ed-label">FOR BRANDS &amp; BUSINESSES</span>
            <h2 id="brand-inquiry-title">Launch a creator <span className="serif-italic" style={{ color: "var(--cobalt)" }}>campaign.</span></h2>
          </div>
          <button className="inquiry-close" type="button" onClick={() => dialog.current?.close()} aria-label="Close inquiry form">×</button>
        </div>
        {feedback?.kind === "success" ? <div className="inquiry-success" role="status"><h3>Thanks for the introduction.</h3><p>{feedback.text}</p><button type="button" className="ed-btn ed-btn-ink ed-btn-sm" onClick={() => dialog.current?.close()}>Done <span aria-hidden="true">→</span></button></div> : <form className="inquiry-form" onSubmit={submit}>
          <div className="inquiry-field-grid">
            <label><span>Your name <i>*</i></span><input name="contactName" required minLength={2} maxLength={100} autoComplete="name" placeholder="Ali Raza" /></label>
            <label><span>Brand or channel <i>*</i></span><input name="brandName" required minLength={2} maxLength={100} autoComplete="organization" placeholder="Your brand or channel" /></label>
            <label><span>Work email <i>*</i></span><input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@company.com" /></label>
            <label><span>Campaign budget <small>optional</small></span><select name="budgetRange" defaultValue=""><option value="">Choose a range</option>{budgetOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
            <label className="inquiry-wide"><span>Brief idea <i>*</i></span><textarea name="message" required minLength={10} maxLength={2000} rows={3} placeholder="What do you want creators to clip or film? (e.g. podcast highlights, product reels, app launch)" /></label>
          </div>
          <details className="inquiry-optional-details">
            <summary>Add optional details (WhatsApp, platforms, website)</summary>
            <div className="inquiry-field-grid" style={{ marginTop: 12 }}>
              <label><span>WhatsApp / Phone</span><input name="phone" type="tel" maxLength={40} autoComplete="tel" placeholder="+92 300 0000000" /></label>
              <label><span>Platforms</span><select name="platforms" defaultValue=""><option value="">Choose a platform</option><option value="ALL">Instagram, TikTok &amp; YouTube</option><option value="INSTAGRAM">Instagram Reels</option><option value="TIKTOK">TikTok</option><option value="YOUTUBE">YouTube Shorts</option></select></label>
              <label><span>Industry</span><input name="industry" maxLength={120} placeholder="e.g. D2C, food, tech, podcast" /></label>
              <label><span>Website <small>https://</small></span><input name="website" type="url" maxLength={500} placeholder="https://yourbrand.com" /></label>
              <label className="inquiry-wide"><span>Target audience &amp; objective</span><input name="goals" maxLength={700} placeholder="Who should see this campaign?" /></label>
            </div>
          </details>
          <div className="inquiry-honeypot" aria-hidden="true" data-nosnippet="">
            <input name="fax" type="text" autoComplete="off" tabIndex={-1} defaultValue="" />
          </div>
          {feedback?.kind === "error" && <p className="inquiry-error" role="alert">{feedback.text}</p>}
          <div className="inquiry-form-foot"><p>We respond within 24 hours with a tailored pool structure and creator rollout plan.</p><button className="ed-btn ed-btn-ink" type="submit" aria-label="Send inquiry" disabled={pending}>{pending ? "Sending…" : "Send campaign enquiry"} <span aria-hidden="true">→</span></button></div>
        </form>}
      </div>
    </dialog>
  );
}
