/**
 * Create (or reset the password of) the federation's SUPER_ADMIN account.
 * Used once per environment instead of the demo seed accounts.
 *
 *   ADMIN_EMAIL=... ADMIN_NAME="..." ADMIN_PASSWORD='...' npm run admin:create
 *
 * Values come from environment variables (not command arguments) so the
 * password does not appear in the process list. Password: 12+ characters with
 * lower case, upper case, a digit and a symbol.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";

const prisma = new PrismaClient();

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim() || "Administrateur FRMJJ";
  const password = process.env.ADMIN_PASSWORD ?? "";

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("Set ADMIN_EMAIL to a valid email address.");
  if (password === "ChangeMe!2026") fail("That is the public demo password — choose another one.");
  if (
    password.length < 12 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    fail("ADMIN_PASSWORD must be 12+ characters with lower case, upper case, a digit and a symbol.");
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "SUPER_ADMIN", isActive: true, failedLoginCount: 0, lockedUntil: null },
    create: { email, name, role: "SUPER_ADMIN", passwordHash },
  });
  console.info(`✓ SUPER_ADMIN ready: ${user.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
