import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const ALLOWED_SERVE_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska"]);

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await requireApiRole();
  if ("error" in authResult) return authResult.error;
  const user = authResult.user;

  const { id } = await params;
  if (!id || id.length > 40) {
    return Response.json({ ok: false, message: "Invalid draft ID." }, { status: 400 });
  }

  const draft = await prisma.draftSubmission.findUnique({
    where: { id },
    select: { id: true, userId: true, fileName: true, mimeType: true, fileData: true },
  });
  if (!draft) return Response.json({ ok: false, message: "Draft not found." }, { status: 404 });
  if (user.role !== "ADMIN" && draft.userId !== user.id) {
    return Response.json({ ok: false, message: "You cannot view this draft." }, { status: 403 });
  }

  const contentType = ALLOWED_SERVE_TYPES.has(draft.mimeType) ? draft.mimeType : "application/octet-stream";
  const safeName = draft.fileName.replace(/[^\w.\-]/g, "_").slice(0, 120) || "draft.mp4";

  return new Response(new Uint8Array(draft.fileData) as BodyInit, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
