import { prisma } from "@/lib/prisma";
import { sendMail } from "@/server/leads/mailer";

export async function notifyUser(userId: string, title: string, body: string, options: { email?: boolean } = {}) {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, suspendedAt: true } });
    if (!user || user.suspendedAt) return;
    await prisma.notification.create({ data: { userId, type: "GENERAL", title, body } });
    if (options.email && user.email) {
      await sendMail({ to: user.email, subject: `PACLIPS: ${title}`, text: body }).catch(() => ({ status: "failed" as const }));
    }
  } catch {
    // Notification delivery must not roll back an already completed marketplace action.
  }
}
