import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { Pool } from "pg";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (process.env.ADMIN_BOOTSTRAP_CONFIRM !== "yes") {
    throw new Error("Set ADMIN_BOOTSTRAP_CONFIRM=yes to confirm this one-time role change.");
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Pass the exact email of an existing, verified owner account.");
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const pool = new Pool({ connectionString, max: 1 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true, suspendedAt: true, emailVerified: true },
    });
    if (!user) throw new Error("No account exists for that email. Sign in through the configured provider first.");
    if (!user.emailVerified) throw new Error("The account email is not verified.");
    if (user.suspendedAt) throw new Error("A suspended account cannot be promoted.");

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "ADMIN_BOOTSTRAP_ROLE_GRANTED",
          entityType: "USER",
          entityId: user.id,
          details: { email: user.email, previousRole: user.role },
        },
      });
    });

    console.info(`Granted ADMIN to existing verified account ${user.email}.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Admin bootstrap failed.");
  process.exitCode = 1;
});
