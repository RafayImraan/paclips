import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { leadRateLimitKey } from "@/server/leads/client-key";
import { sendMail } from "@/server/leads/mailer";
import { allowLeadRequest } from "@/server/leads/rate-limit";
import { generalContactSchema } from "@/server/leads/schema";
import { enqueueAgentEvent } from "@/server/agent/webhooks";
import { readBoundedJson } from "@/server/security/guards";

export async function POST(request: Request) {
  const parsedJson = await readBoundedJson(request, 24_576);
  if (!parsedJson.ok) {
    return NextResponse.json({ error: parsedJson.error }, { status: parsedJson.status });
  }

  const parsed = generalContactSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the required fields and try again." }, { status: 400 });
  }

  const inquiry = parsed.data;
  if (inquiry.fax) return NextResponse.json({ ok: true, emailStatus: "queued" }, { status: 201 });

  try {
    if (!(await allowLeadRequest(leadRateLimitKey(request, inquiry.email)))) {
      return NextResponse.json({ error: "Please wait before sending another message." }, { status: 429 });
    }

    const recentFromEmail = await prisma.lead.count({
      where: { email: inquiry.email, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    });
    if (recentFromEmail >= 3) {
      return NextResponse.json({ error: "Please wait before sending another message." }, { status: 429 });
    }

    const lead = await prisma.lead.create({
      data: {
        brandName: "General contact",
        contactName: inquiry.contactName,
        email: inquiry.email,
        goals: inquiry.topic,
        message: inquiry.message,
        status: "NEW",
        source: "GENERAL_CONTACT",
      },
    });
    await enqueueAgentEvent("lead.created", { leadId: lead.id, brandName: lead.brandName, status: lead.status, source: lead.source });
    await prisma.auditLog.create({ data: { action: "LEAD_CREATED", entityType: "LEAD", entityId: lead.id, details: { source: "GENERAL_CONTACT", topic: inquiry.topic } } });

    const admins = await prisma.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } });
    if (admins.length) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: "LEAD" as const,
          title: "New PACLIPS contact message",
          body: `${inquiry.contactName} sent a general message about ${inquiry.topic}.`,
        })),
      });
    }

    const alertStatus = env.ADMIN_ALERT_EMAILS
      ? (
          await sendMail({
            to: env.ADMIN_ALERT_EMAILS.split(",").map((address) => address.trim()).filter(Boolean),
            subject: `New PACLIPS contact message: ${inquiry.topic}`,
            text: [`Name: ${inquiry.contactName}`, `Email: ${inquiry.email}`, `Topic: ${inquiry.topic}`, "", inquiry.message].join("\n"),
          })
        ).status
      : "mock";

    await prisma.auditLog.create({ data: { action: "LEAD_ADMIN_ALERT_RECORDED", entityType: "LEAD", entityId: lead.id, details: { source: "GENERAL_CONTACT", delivery: alertStatus } } });

    return NextResponse.json(
      {
        ok: true,
        emailStatus: alertStatus,
        message:
          alertStatus === "sent"
            ? "Thanks. Your message was delivered and the PACLIPS team will follow up."
            : "Thanks. Your message is saved with the PACLIPS team and we’ll follow up.",
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "The contact service is temporarily unavailable. Please try again shortly." },
      { status: 503 },
    );
  }
}
