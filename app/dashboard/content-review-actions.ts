"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/authz";
import { correctSamePostUrl, reportContentReviewIncident, reportPostMadePublic } from "@/server/submissions/content-review-workflow";

const id = z.string().trim().min(1).max(40);
const securePostUrl = z.string().trim().url().max(500).refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}, "Use a supported public HTTPS post URL.");

function refreshReviewSurfaces() {
  revalidatePath("/dashboard");
  revalidatePath("/admin/submissions");
  revalidatePath("/brand");
}

export async function reportPostPublic(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = id.safeParse(formData.get("submissionId"));
  if (!parsed.success) return;
  if (await reportPostMadePublic(user.id, parsed.data)) refreshReviewSurfaces();
}

export async function correctPostUrl(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = z.object({ submissionId: id, url: securePostUrl }).safeParse({
    submissionId: formData.get("submissionId"),
    url: formData.get("url"),
  });
  if (!parsed.success) return;
  if (await correctSamePostUrl(user.id, parsed.data.submissionId, parsed.data.url)) refreshReviewSurfaces();
}

export async function reportContentIncident(formData: FormData) {
  const user = await requireRole("CREATOR");
  const parsed = z.object({
    submissionId: id,
    reason: z.enum(["INACCESSIBLE", "MATERIAL_EDIT"]),
    note: z.string().trim().min(3).max(500),
  }).safeParse({
    submissionId: formData.get("submissionId"),
    reason: formData.get("reason"),
    note: formData.get("note"),
  });
  if (!parsed.success) return;
  if (await reportContentReviewIncident(user.id, parsed.data.submissionId, parsed.data.reason, parsed.data.note)) refreshReviewSurfaces();
}
