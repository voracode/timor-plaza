/**
 * Create the first (or any) staff account from the command line.
 *
 *   npm run admin:create -- --email you@company.com --name "Your Name"
 *   npm run admin:create -- --email a@b.co --name "A B" --role HR_RECRUITER
 *   npm run admin:create -- --email a@b.co --name "A B" --password "Str0ng-Passw0rd!"
 *
 * Without --password a strong random one is generated and printed ONCE.
 * Default role is SUPER_ADMIN. Refuses to run if the e-mail already exists.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { randomBytes, randomInt } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Role } from "../src/generated/prisma/client";
import { ROLES } from "../src/lib/rbac";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

function generatePassword(): string {
  const pools = ["abcdefghjkmnpqrstuvwxyz", "ABCDEFGHJKMNPQRSTUVWXYZ", "23456789", "-_.!#"];
  const all = pools.join("");
  const chars = pools.map((p) => p[randomInt(p.length)]!);
  while (chars.length < 20) chars.push(all[randomInt(all.length)]!);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  const role = (arg("role") ?? "SUPER_ADMIN") as Role;
  const given = arg("password");

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name || name.length < 2) {
    console.error('Usage: npm run admin:create -- --email <email> --name "<name>" [--role <ROLE>] [--password <pw>]');
    process.exit(1);
  }
  if (!(ROLES as readonly string[]).includes(role)) {
    console.error(`Unknown role "${role}". Valid: ${ROLES.join(", ")}`);
    process.exit(1);
  }
  if (given && (given.length < 12 || !/[a-z]/.test(given) || !/[A-Z]/.test(given) || !/\d/.test(given))) {
    console.error("Password must be at least 12 characters with upper- and lower-case letters and a digit.");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
      console.error(`A user with ${email} already exists.`);
      process.exit(1);
    }

    const password = given ?? generatePassword();
    const id = randomBytes(16).toString("hex");
    // Same Argon2id parameters as src/lib/auth.ts, so sign-in verifies it.
    const passwordHash = await hash(password, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });

    await prisma.$transaction(async (tx) => {
      await tx.user.create({ data: { id, name, email, emailVerified: true, role, isActive: true } });
      await tx.account.create({
        data: { id: randomBytes(16).toString("hex"), accountId: id, providerId: "credential", userId: id, password: passwordHash },
      });
      await tx.auditLog.create({
        data: { actorId: null, action: "CREATE", entityType: "User", entityId: id, afterJson: { email, name, role, via: "cli" } },
      });
    });

    console.log(`Created ${role} account for ${email}`);
    if (!given) {
      console.log(`Temporary password (shown once, change it after first sign-in): ${password}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
