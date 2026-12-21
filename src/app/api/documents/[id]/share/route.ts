import { handle, parseJsonBody } from "@/lib/http/errors";
import { requireJsonContentType } from "@/lib/http/request";
import { shareBody, uuidParam } from "@/lib/http/schemas";
import { requireUserApi } from "@/server/auth/session";
import { addShare } from "@/server/documents/commands";

export const POST = handle(
  async (req: Request, ctx: RouteContext<"/api/documents/[id]/share">) => {
    const user = await requireUserApi();
    const id = uuidParam.parse((await ctx.params).id);
    requireJsonContentType(req);
    const { email, role } = shareBody.parse(await parseJsonBody(req));
    const share = await addShare(user.id, id, email, role);
    return Response.json(share, { status: 201 });
  },
);
