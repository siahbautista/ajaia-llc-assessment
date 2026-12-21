import { AppError, handle, parseJsonBody } from "@/lib/http/errors";
import { requireJsonContentType } from "@/lib/http/request";
import { loginBody } from "@/lib/http/schemas";
import { authenticate } from "@/server/auth/authenticate";
import { setSessionCookie } from "@/server/auth/session";
import { prisma } from "@/server/db/client";

export const POST = handle(async (req: Request) => {
  requireJsonContentType(req);
  const { email, password } = loginBody.parse(await parseJsonBody(req));

  const user = await authenticate(email, password, (address) =>
    prisma.user.findUnique({
      where: { email: address },
      select: { id: true, passwordHash: true },
    }),
  );
  if (!user) {
    throw new AppError(401, "invalid_credentials", "Invalid email or password");
  }

  await setSessionCookie(user.id);
  return Response.json({ ok: true });
});
