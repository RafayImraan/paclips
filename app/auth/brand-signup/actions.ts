"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const brandSignupSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  brandName: z.string().trim().min(2, "Brand name must be at least 2 characters.").max(100),
  brandSlug: z.string().trim().min(2, "Brand slug must be at least 2 characters.").max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens only."),
  website: z.string().trim().url("Enter a valid website URL.").refine((value) => {
    try { const url = new URL(value); return url.protocol === "https:"; } catch { return false; }
  }, "Website must use HTTPS."),
});

export async function signupBrand(formData: FormData): Promise<void> {
  const parsed = brandSignupSchema.safeParse({
    email: formData.get("email"),
    brandName: formData.get("brandName"),
    brandSlug: formData.get("brandSlug"),
    website: formData.get("website"),
  });

  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Please fix the errors below.";
    redirect(`/auth/brand-signup?error=${encodeURIComponent(firstError)}`);
  }

  const { email, brandName, brandSlug, website } = parsed.data;

  try {
    const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, select: { id: true } });
    if (existingUser) {
      redirect(`/auth/brand-signup?error=${encodeURIComponent("An account with this email already exists.")}`);
    }

    const existingBrand = await prisma.brand.findUnique({ where: { slug: brandSlug }, select: { id: true } });
    if (existingBrand) {
      redirect(`/auth/brand-signup?error=${encodeURIComponent("This brand slug is already taken. Choose another.")}`);
    }

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: email.toLowerCase(),
          emailVerified: null,
          role: "BRAND",
        },
      });

      await tx.brand.create({
        data: {
          name: brandName,
          slug: brandSlug,
          websites: [website],
          verified: false,
          ownerId: user.id,
        },
      });

      const admins = await tx.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } });
      if (admins.length) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            type: "GENERAL" as const,
            title: "New brand signup pending review",
            body: `${brandName} (${brandSlug}) signed up and is waiting for brand verification.`,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "BRAND_SELF_SIGNUP",
          entityType: "BRAND",
          entityId: brandSlug,
          details: { email, brandName, brandSlug, website },
        },
      });
    });

    revalidatePath("/admin/approvals");
    redirect(`/auth/brand-signup?registered=1`);
  } catch {
    redirect(`/auth/brand-signup?error=${encodeURIComponent("Unable to create brand account. Try again later.")}`);
  }
}
