import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export type ErrorBody = { error: { code: string; message: string } };

export type ErrorResult = { status: number; body: ErrorBody };

function result(status: number, code: string, message: string): ErrorResult {
  return { status, body: { error: { code, message } } };
}

function describeZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.map(String).join(".");
      return field ? `${field}: ${issue.message}` : issue.message;
    })
    .join("; ");
}

export function toErrorResponse(
  error: unknown,
  log: (error: unknown) => void = console.error,
): ErrorResult {
  if (error instanceof AppError) {
    return result(error.status, error.code, error.message);
  }
  if (error instanceof ZodError) {
    return result(400, "invalid_input", describeZodError(error));
  }
  log(error);
  return result(500, "internal_error", "Something went wrong");
}

export function handle<A extends unknown[]>(
  fn: (...args: A) => Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      return Response.json(body, { status });
    }
  };
}
export async function parseJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError(400, "invalid_json", "Request body must be valid JSON");
  }
}
