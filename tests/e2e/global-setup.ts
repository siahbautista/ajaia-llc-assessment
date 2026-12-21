import { execSync } from "node:child_process";
import { testEnv } from "./env";

export default function globalSetup() {
  const env = { ...process.env, ...testEnv };
  const run = (command: string, input?: string) =>
    execSync(command, { env, input, stdio: ["pipe", "inherit", "inherit"] });

  run("npx prisma migrate deploy");
  run(
    "npx prisma db execute --stdin",
    'TRUNCATE TABLE "DocumentShare", "Document", "User" RESTART IDENTITY CASCADE;',
  );
  run("npx tsx prisma/seed.ts");
}
