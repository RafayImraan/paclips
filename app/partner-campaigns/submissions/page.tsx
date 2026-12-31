import { redirect } from "next/navigation";
import { requireRole } from "@/lib/authz";

export const dynamic = "force-dynamic";

export default async function PartnerSubmissionHistoryRedirect() {
  await requireRole("CREATOR");
  redirect("/dashboard#my-submissions");
}
