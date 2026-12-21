import {
  ContentTooLargeError,
  MAX_UPLOAD_BYTES,
  markdownToContent,
  textToContent,
  titleFromFilename,
  validateUpload,
} from "@/lib/domain/import";
import type { UploadRejection } from "@/lib/domain/import";
import { AppError, handle } from "@/lib/http/errors";
import { requireSameOrigin } from "@/lib/http/request";
import { requireUserApi } from "@/server/auth/session";
import { createDocument } from "@/server/documents/commands";

const MULTIPART_OVERHEAD_BYTES = 16 * 1024;

const TOO_LARGE = new AppError(413, "too_large", "File is larger than 1 MB");
const REJECTIONS: Record<UploadRejection, AppError> = {
  unsupported_type: new AppError(
    415,
    "unsupported_type",
    "Only .txt and .md files are supported",
  ),
  too_large: TOO_LARGE,
};

function declaredLength(req: Request): number {
  const value = Number(req.headers.get("content-length"));
  return Number.isFinite(value) ? value : 0;
}

export const POST = handle(async (req: Request) => {
  const user = await requireUserApi();
  requireSameOrigin(req);
  if (declaredLength(req) > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
    throw TOO_LARGE;
  }
  const type = req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "multipart/form-data") {
    throw new AppError(400, "invalid_input", "Send the file as multipart/form-data");
  }
  const form = await req.formData().catch(() => {
    throw new AppError(400, "invalid_input", "Malformed form data");
  });
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new AppError(400, "missing_file", "Attach a file in the 'file' field");
  }
  const rejection = validateUpload(file.name, file.size);
  if (rejection) throw REJECTIONS[rejection];

  const text = (await file.text()).replace(/^\uFEFF/, "");
  let content;
  try {
    content = file.name.toLowerCase().endsWith(".md")
      ? markdownToContent(text)
      : textToContent(text);
  } catch (error) {
    if (error instanceof ContentTooLargeError) throw TOO_LARGE;
    throw error;
  }
  const doc = await createDocument(user.id, titleFromFilename(file.name), content);
  return Response.json({ id: doc.id, title: doc.title }, { status: 201 });
});
