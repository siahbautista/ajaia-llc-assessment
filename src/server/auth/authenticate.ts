import { hashPassword, verifyPassword } from "./password";

export type CredentialRecord = { id: string; passwordHash: string };
export type FindUserByEmail = (
  email: string,
) => Promise<CredentialRecord | null>;

// Verifying against this for unknown emails keeps the scrypt cost, and so the
// response time, the same as for a known email with a wrong password.
const DUMMY_HASH = hashPassword("dummy-password-for-timing-equalisation");

export async function authenticate(
  email: string,
  password: string,
  findUserByEmail: FindUserByEmail,
): Promise<{ id: string } | null> {
  const user = await findUserByEmail(email);
  const passwordOk = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  return user && passwordOk ? { id: user.id } : null;
}
