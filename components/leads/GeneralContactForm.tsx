"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";

const topics = [
  ["campaign", "Campaign question"],
  ["creator", "Creator support"],
  ["account", "Account help"],
  ["privacy", "Privacy or data request"],
  ["other", "Something else"],
] as const;

export function GeneralContactForm() {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setFeedback(null);
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      const result = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setFeedback({ kind: "error", text: result.error ?? "We couldn’t send your message. Please try again." });
        return;
      }
      setFeedback({ kind: "success", text: result.message ?? "Your message is with the PACLIPS team." });
      formElement.reset();
    } catch {
      setFeedback({ kind: "error", text: "We couldn’t reach the PACLIPS team. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="general-contact-title">
      <span className="ed-label">DIRECT MESSAGE</span>
      <h2 id="general-contact-title" style={{ marginTop: 8, marginBottom: 20, fontSize: "clamp(26px, 3vw, 34px)", fontWeight: 900, lineHeight: 1.05 }}>
        Tell the team <span className="serif-italic" style={{ color: "var(--cobalt)" }}>what you need.</span>
      </h2>
      {feedback?.kind === "success" ? (
        <div className="inquiry-success" role="status">
          <h3>Message received.</h3>
          <p>{feedback.text}</p>
        </div>
      ) : (
        <form className="inquiry-form" onSubmit={submit}>
          <div className="inquiry-field-grid">
            <label>
              <span>Topic <i>*</i></span>
              <select name="topic" required defaultValue="">
                <option value="" disabled>Choose a topic</option>
                {topics.map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Your name <i>*</i></span>
              <input name="contactName" required minLength={2} maxLength={100} autoComplete="name" placeholder="Your name" />
            </label>
            <label className="inquiry-wide">
              <span>Email <i>*</i></span>
              <input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" />
            </label>
            <label className="inquiry-wide">
              <span>Message <i>*</i></span>
              <textarea name="message" required minLength={10} maxLength={4000} rows={5} placeholder="How can the PACLIPS team help?" />
            </label>
          </div>
          <label className="inquiry-honeypot" aria-hidden="true" tabIndex={-1}>
            Leave this field empty
            <input name="fax" autoComplete="off" tabIndex={-1} />
          </label>
          {feedback?.kind === "error" && <p className="inquiry-error" role="alert">{feedback.text}</p>}
          <div className="inquiry-form-foot">
            <p>Use the brand inquiry form for new campaigns. General messages go straight to our support desk.</p>
            <button className="ed-btn ed-btn-ink" type="submit" disabled={pending}>
              {pending ? "Sending…" : "Send message"}
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
