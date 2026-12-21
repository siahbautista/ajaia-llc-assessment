import { parse } from "dotenv";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../..");
const file = [".env.test", ".env.test.example"]
  .map((name) => resolve(root, name))
  .find((path) => existsSync(path));

const values = file ? parse(readFileSync(file)) : {};

export const testEnv = {
  DATABASE_URL: values.DATABASE_URL ?? "",
  DIRECT_URL: values.DIRECT_URL ?? values.DATABASE_URL ?? "",
  SESSION_SECRET:
    values.SESSION_SECRET ?? "e2e-only-session-secret-0123456789abcdef0123456789",
};

for (const url of [testEnv.DATABASE_URL, testEnv.DIRECT_URL]) {
  if (!/test/i.test(new URL(url).pathname)) {
    throw new Error("E2E database name must contain 'test'; refusing to run");
  }
}
