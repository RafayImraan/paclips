import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { allowLeadRequest } from "@/server/leads/rate-limit";
import { leadRateLimitKey } from "@/server/leads/client-key";
import { brandInquirySchema, inquiryUrls } from "@/server/leads/schema";
import { draftOutreach } from "@/server/leads/outreach";
import { fetchPublicSiteContext } from "@/server/leads/site-context";
import { sendMail } from "@/server/leads/mailer";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { readBoundedJson } from "@/server/security/guards";

const GLOBAL_HOURLY_LEAD_CAP = 60;

export async function POST(request: Request) {
  const parsedJson = await readBoundedJson(request, 32_768);
  if (!parsedJson.ok) {
    return NextResponse.json({ error: parsedJson.error }, { status: parsedJson.status });
  }

  const parsed = brandInquirySchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the required fields and secure website URLs." }, { status: 400 });
  }
  const inquiry = parsed.data;

  // Quietly accept honeypot submissions without storing or sending them.
  if (inquiry.fax) return NextResponse.json({ ok: true, emailStatus: "queued" }, { status: 201 });

  const urls = inquiryUrls(inquiry);
  if (!urls.success) {
    return NextResponse.json({ error: "Use up to six secure website and social links." }, { status: 400 });
  }

  try {
    if (!(await allowLeadRequest(leadRateLimitKey(request, inquiry.email)))) {
      return NextResponse.json({ error: "Please wait before sending another inquiry." }, { status: 429 });
    }

    const [recentFromEmail, globalRecentLeads] = await Promise.all([
      prisma.lead.count({ where: { email: inquiry.email, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
      prisma.lead.count({ where: { createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } }),
    ]);
    if (recentFromEmail >= 3 || globalRecentLeads >= GLOBAL_HOURLY_LEAD_CAP) {
      return NextResponse.json({ error: "Please wait before sending another inquiry." }, { status: 429 });
    }

    const campaignGoals = [
      inquiry.goals,
      inquiry.industry && `Industry: ${inquiry.industry}`,
      inquiry.audience && `Target audience: ${inquiry.audience}`,
      inquiry.platforms && `Platforms: ${inquiry.platforms}`,
    ]
      .filter(Boolean)
      .join("\n");

    const context = await fetchPublicSiteContext(urls.urls[0]);
    const draft = await draftOutreach({
      brandName: inquiry.brandName,
      contactName: inquiry.contactName,
      budgetRange: inquiry.budgetRange,
      goals: campaignGoals,
      message: inquiry.message,
      context,
    });

    const lead = await prisma.lead.create({
      data: {
        brandName: inquiry.brandName,
        urls: urls.urls,
        contactName: inquiry.contactName,
        email: inquiry.email,
        phone: inquiry.phone || null,
        budgetRange: inquiry.budgetRange ?? null,
        goals: campaignGoals || null,
        message: inquiry.message,
        status: "NEW",
        source: "WEBSITE",
        messages: { create: { direction: "OUTBOUND", subject: draft.subject, body: draft.text, aiGenerated: true } },
      },
    });
    await enqueueAgentEvent("lead.created", { leadId: lead.id, brandName: lead.brandName, status: lead.status });
    await prisma.auditLog.create({ data: { action: "LEAD_CREATED", entityType: "LEAD", entityId: lead.id, details: { source: "WEBSITE", outreachProvider: draft.provider } } });

    const admins = await prisma.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } });
    if (admins.length) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: "LEAD" as const,
          title: `New brand inquiry: ${lead.brandName}`,
          body: `${lead.contactName} submitted a campaign inquiry. Review the lead and outreach draft in the admin CRM.`,
        })),
      });
    }

    // Never auto-email arbitrary third-party addresses from an unauthenticated form unless explicitly opted in.
    const shouldAutoEmail = env.LEAD_AUTO_EMAIL_ENABLED === "true";
    const [outreachResult, adminAlertResult] = await Promise.all([
      shouldAutoEmail
        ? sendMail({ to: lead.email, subject: draft.subject, text: draft.text })
        : Promise.resolve({ status: "mock" as const }),
      env.ADMIN_ALERT_EMAILS
        ? sendMail({
            to: env.ADMIN_ALERT_EMAILS.split(",").map((address) => address.trim()).filter(Boolean),
            subject: `New PACLIPS brand inquiry: ${lead.brandName}`,
            text: [`Brand: ${lead.brandName}`, `Contact: ${lead.contactName}`, `Email: ${lead.email}`, `Budget: ${lead.budgetRange ?? "Not provided"}`, `Goals: ${lead.goals ?? "Not provided"}`, `Message: ${lead.message ?? "Not provided"}`, "", "Outreach draft:", draft.text].join("\n"),
          })
        : Promise.resolve({ status: "mock" as const }),
    ]);

    await prisma.auditLog.create({ data: { action: "LEAD_ADMIN_ALERT_RECORDED", entityType: "LEAD", entityId: lead.id, details: { delivery: adminAlertResult.status } } });

    if (outreachResult.status === "sent") {
      const sentAt = new Date();
      await prisma.$transaction([
        prisma.leadMessage.updateMany({ where: { leadId: lead.id, direction: "OUTBOUND", sentAt: null }, data: { sentAt } }),
        prisma.lead.update({ where: { id: lead.id }, data: { status: "CONTACTED" } }),
        prisma.auditLog.create({ data: { action: "LEAD_OUTREACH_SENT", entityType: "LEAD", entityId: lead.id, details: { provider: "resend" } } }),
      ]);
    }

    return NextResponse.json(
      {
        ok: true,
        emailStatus: outreachResult.status,
        message:
          outreachResult.status === "sent"
            ? "Thanks. Your inquiry was received and the PACLIPS team has sent a first note."
            : "Thanks. Your inquiry is saved with the PACLIPS team and we will follow up shortly.",
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "The inquiry service is temporarily unavailable. Please try again shortly." },
      { status: 503 },
    );
  }
}
