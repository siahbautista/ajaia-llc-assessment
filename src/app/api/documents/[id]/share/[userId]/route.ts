import { handle } from "@/lib/http/errors";
import { requireSameOrigin } from "@/lib/http/request";
import { uuidParam } from "@/lib/http/schemas";
import { requireUserApi } from "@/server/auth/session";
import { removeShare } from "@/server/documents/commands";

export const DELETE = handle(
  async (
    req: Request,
    ctx: RouteContext<"/api/documents/[id]/share/[userId]">,
  ) => {
    requireSameOrigin(req);
    const user = await requireUserApi();
    const { id, userId } = await ctx.params;
    await removeShare(
      user.id,
      uuidParam.parse(id),
      uuidParam.parse(userId),
    );
    return Response.json({ ok: true });
  },
);
