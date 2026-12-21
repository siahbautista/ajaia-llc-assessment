import { AppError } from "./errors";

export function requireJsonContentType(req: Request): void {
  const type = req.headers.get("content-type")?.split(";")[0]?.trim();
  if (type?.toLowerCase() !== "application/json") {
    throw new AppError(
      415,
      "unsupported_media_type",
      "Content-Type must be application/json",
    );
  }
}

export function requireSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (origin === null) return;
  const forwarded = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || req.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = new URL(origin).host;
  } catch {
    originHost = null;
  }
  if (originHost === null || originHost !== host) {
    throw new AppError(403, "forbidden_origin", "Cross-origin requests are not allowed");
  }
}
