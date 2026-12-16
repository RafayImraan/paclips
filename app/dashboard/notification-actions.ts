"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function markNotificationRead(formData: FormData) {
  const user = await requireUser();
  const parsed = z.string().trim().min(1).max(40).safeParse(formData.get("notificationId"));
  if (!parsed.success) return;
  await prisma.notification.updateMany({ where: { id: parsed.data, userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/dashboard"); revalidatePath("/brand"); revalidatePath("/admin");
}
