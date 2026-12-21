import { handle, parseJsonBody } from "@/lib/http/errors";
import { requireJsonContentType } from "@/lib/http/request";
import { createDocumentBody } from "@/lib/http/schemas";
import { requireUserApi } from "@/server/auth/session";
import { createDocument } from "@/server/documents/commands";
import { listDocuments } from "@/server/documents/queries";

export const GET = handle(async () => {
  const user = await requireUserApi();
  return Response.json(await listDocuments(user.id));
});

export const POST = handle(async (req: Request) => {
  const user = await requireUserApi();
  requireJsonContentType(req);
  const { title } = createDocumentBody.parse(await parseJsonBody(req));
  const doc = await createDocument(user.id, title);
  return Response.json(doc, { status: 201 });
});
