import { handle, parseJsonBody } from "@/lib/http/errors";
import { requireJsonContentType, requireSameOrigin } from "@/lib/http/request";
import { updateDocumentBody, uuidParam } from "@/lib/http/schemas";
import { requireUserApi } from "@/server/auth/session";
import { deleteDocument, updateDocument } from "@/server/documents/commands";
import { getDocumentForUser } from "@/server/documents/queries";

export const GET = handle(
  async (_req: Request, ctx: RouteContext<"/api/documents/[id]">) => {
    const user = await requireUserApi();
    const id = uuidParam.parse((await ctx.params).id);
    return Response.json(await getDocumentForUser(user.id, id));
  },
);

export const PATCH = handle(
  async (req: Request, ctx: RouteContext<"/api/documents/[id]">) => {
    const user = await requireUserApi();
    const id = uuidParam.parse((await ctx.params).id);
    requireJsonContentType(req);
    const changes = updateDocumentBody.parse(await parseJsonBody(req));
    return Response.json(await updateDocument(user.id, id, changes));
  },
);

export const DELETE = handle(
  async (req: Request, ctx: RouteContext<"/api/documents/[id]">) => {
    requireSameOrigin(req);
    const user = await requireUserApi();
    const id = uuidParam.parse((await ctx.params).id);
    await deleteDocument(user.id, id);
    return Response.json({ ok: true });
  },
);
