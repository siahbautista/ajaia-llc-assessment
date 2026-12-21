type ApiResult<T> = { ok: true; data: T } | { ok: false; message: string; code?: string };

const KEEPALIVE_LIMIT_BYTES = 60 * 1024;
const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

export async function apiRequest<T = unknown>(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
  options: { keepalive?: boolean } = {},
): Promise<ApiResult<T>> {
  try {
    const serialized = body === undefined ? undefined : JSON.stringify(body);
    const keepalive =
      options.keepalive === true &&
      (serialized === undefined || new Blob([serialized]).size <= KEEPALIVE_LIMIT_BYTES);
    const res = await fetch(url, {
      method,
      headers: serialized === undefined ? undefined : { "Content-Type": "application/json" },
      body: serialized,
      keepalive,
    });
    const payload: unknown = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: payload as T };
    const error = (
      payload as { error?: { message?: unknown; code?: unknown } } | null
    )?.error;
    return {
      ok: false,
      message:
        typeof error?.message === "string" ? error.message : FALLBACK_MESSAGE,
      code: typeof error?.code === "string" ? error.code : undefined,
    };
  } catch {
    return { ok: false, message: "Network error. Check your connection and try again." };
  }
}
