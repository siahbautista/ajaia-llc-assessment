import "dotenv/config";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../src/lib/demo-accounts";
import { hashPassword } from "../src/server/auth/password";
import { prisma } from "../src/server/db/client";

async function main() {
  for (const { name, email } of DEMO_ACCOUNTS) {
    await prisma.user.upsert({
      where: { email },
      update: { name, passwordHash: hashPassword(DEMO_PASSWORD) },
      create: { name, email, passwordHash: hashPassword(DEMO_PASSWORD) },
    });
  }
  console.log(`Seeded ${DEMO_ACCOUNTS.length} demo users`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
