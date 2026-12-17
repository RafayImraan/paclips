import { requireApiRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { matchesVideoMagicBytes } from "@/server/security/guards";

export const runtime = "nodejs";

const ALLOWED_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska"]);
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BYTES + 256 * 1024;
const MAX_DRAFTS_PER_CAMPAIGN = 10;

async function readBoundedFormData(request: Request, maxBytes: number) {
  const contentType = request.headers.get("content-type");
  if (!contentType?.toLowerCase().startsWith("multipart/form-data;") || !request.body) {
    throw new Error("INVALID_FORM_DATA");
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error("UPLOAD_TOO_LARGE");
    }
    chunks.push(value);
  }

  const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  const boundedRequest = new Request(request.url, {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
  return boundedRequest.formData();
}

export async function POST(request: Request) {
  const authResult = await requireApiRole("CREATOR");
  if ("error" in authResult) return authResult.error;
  const user = authResult.user;

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return Response.json({ ok: false, message: "Upload exceeds the 4 MB video limit." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await readBoundedFormData(request, MAX_REQUEST_BYTES);
  } catch (error) {
    if (error instanceof Error && error.message === "UPLOAD_TOO_LARGE") {
      return Response.json({ ok: false, message: "Upload exceeds the 4 MB video limit." }, { status: 413 });
    }
    return Response.json({ ok: false, message: "Invalid multipart upload." }, { status: 400 });
  }

  const campaignId = String(form.get("campaignId") ?? "").trim().slice(0, 40);
  const socialAccountId = String(form.get("socialAccountId") ?? "").trim().slice(0, 40) || null;
  const note = String(form.get("note") ?? "").trim().slice(0, 1000) || null;
  const file = form.get("file");

  if (!campaignId || !(file instanceof File)) {
    await prisma.auditLog.create({ data: { actorId: user.id, action: "DRAFT_UPLOAD_FAILED", entityType: "DRAFT", entityId: campaignId || "unknown", details: { reason: "missing_campaign_or_file" } } }).catch(() => undefined);
    return Response.json({ ok: false, message: "Choose a campaign and a draft video." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    await prisma.auditLog.create({ data: { actorId: user.id, action: "DRAFT_UPLOAD_FAILED", entityType: "DRAFT", entityId: campaignId, details: { reason: "invalid_type", mimeType: file.type } } }).catch(() => undefined);
    return Response.json({ ok: false, message: "Upload an MP4, WebM, MOV, or MKV video." }, { status: 400 });
  }
  if (file.size < 12 || file.size > MAX_BYTES) {
    await prisma.auditLog.create({ data: { actorId: user.id, action: "DRAFT_UPLOAD_FAILED", entityType: "DRAFT", entityId: campaignId, details: { reason: "invalid_size", sizeBytes: file.size } } }).catch(() => undefined);
    return Response.json({ ok: false, message: "The draft must be a valid video no larger than 4 MB." }, { status: 400 });
  }

  const member = await prisma.campaignMember.findFirst({
    where: { campaignId, userId: user.id, status: { in: ["JOINED", "ACTIVE"] }, campaign: { status: "ACTIVE", draftApprovalRequired: true } },
    select: { campaignId: true, campaign: { select: { title: true } } },
  });
  if (!member) {
    await prisma.auditLog.create({ data: { actorId: user.id, action: "DRAFT_UPLOAD_FAILED", entityType: "DRAFT", entityId: campaignId, details: { reason: "not_eligible" } } }).catch(() => undefined);
    return Response.json({ ok: false, message: "This campaign is not accepting pre-approval drafts." }, { status: 403 });
  }

  if (socialAccountId) {
    const account = await prisma.socialAccount.findFirst({ where: { id: socialAccountId, creatorProfile: { userId: user.id } }, select: { id: true } });
    if (!account) {
      await prisma.auditLog.create({ data: { actorId: user.id, action: "DRAFT_UPLOAD_FAILED", entityType: "DRAFT", entityId: campaignId, details: { reason: "invalid_social_account" } } }).catch(() => undefined);
      return Response.json({ ok: false, message: "Choose one of your connected accounts." }, { status: 403 });
    }
  }

  const previous = await prisma.draftSubmission.count({ where: { campaignId, userId: user.id } });
  if (previous >= MAX_DRAFTS_PER_CAMPAIGN) {
    return Response.json({ ok: false, message: "Draft upload limit reached for this campaign." }, { status: 429 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesVideoMagicBytes(bytes, file.type)) {
    await prisma.auditLog.create({ data: { actorId: user.id, action: "DRAFT_UPLOAD_FAILED", entityType: "DRAFT", entityId: campaignId, details: { reason: "invalid_magic_bytes", mimeType: file.type } } }).catch(() => undefined);
    return Response.json({ ok: false, message: "The file contents do not match a valid MP4, WebM, MOV, or MKV video." }, { status: 400 });
  }

  const draft = await prisma.$transaction(async (tx) => {
    const created = await tx.draftSubmission.create({
      data: {
        campaignId,
        userId: user.id,
        socialAccountId,
        status: "PENDING",
        version: previous + 1,
        fileName: file.name.replace(/[^\w.\- ]/g, "_").slice(0, 160) || "draft.mp4",
        mimeType: file.type,
        sizeBytes: bytes.byteLength,
        fileData: bytes,
        note,
      },
      select: { id: true, version: true, status: true, createdAt: true },
    });
    await tx.auditLog.create({ data: { actorId: user.id, action: "CREATOR_DRAFT_UPLOADED", entityType: "DRAFT", entityId: created.id, details: { campaignId, version: created.version } } });
    const admins = await tx.user.findMany({ where: { role: "ADMIN", suspendedAt: null }, select: { id: true } });
    if (admins.length) {
      await tx.notification.createMany({ data: admins.map((admin) => ({ userId: admin.id, type: "SUBMISSION" as const, title: "Draft ready for review", body: `A creator uploaded a draft for “${member.campaign.title}”.` })) });
    }
    return created;
  });

  return Response.json({ ok: true, draft }, { status: 201, headers: { "cache-control": "no-store" } });
}
