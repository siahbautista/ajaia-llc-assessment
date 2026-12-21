import { handle } from "@/lib/http/errors";
import { requireSameOrigin } from "@/lib/http/request";
import { clearSessionCookie } from "@/server/auth/session";

export const POST = handle(async (req: Request) => {
  requireSameOrigin(req);
  await clearSessionCookie();
  return Response.json({ ok: true });
});
