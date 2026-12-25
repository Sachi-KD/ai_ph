/** Demo data for development. Safe to run again: existing accounts are left alone. */
import "dotenv/config";
import { db } from "@/lib/db";
import { hashPassword, newPasswordSchema } from "@/lib/password";
import { RoleCode } from "@/generated/prisma/enums";

if (process.env.NODE_ENV === "production") throw new Error("Demo data must not be added in production.");

const passwordHash = await hashPassword(newPasswordSchema.parse(process.env.SEED_PASSWORD));

for (const code of Object.values(RoleCode)) {
  await db.role.upsert({ where: { code }, create: { code }, update: {} });
}

async function pharmacy(name: string, registrationNumber: string, branches: string[]) {
  const row = await db.pharmacy.upsert({
    where: { registrationNumber },
    create: { name, registrationNumber, address: "Demo address", phone: "0110000000" },
    update: {},
  });
  for (const branchName of branches) {
    await db.pharmacyBranch.upsert({
      where: { pharmacyId_branchName: { pharmacyId: row.id, branchName } },
      create: { pharmacyId: row.id, branchName, address: "Demo address" },
      update: {},
    });
  }
  return row.id;
}

async function user(email: string, name: string, code: RoleCode, pharmacyId?: string, branchName?: string) {
  const branch =
    pharmacyId && branchName
      ? await db.pharmacyBranch.findUniqueOrThrow({
          where: { pharmacyId_branchName: { pharmacyId, branchName } },
        })
      : null;
  await db.user.upsert({
    where: { email },
    create: {
      email, name, passwordHash,
      mustChangePassword: false,
      role: { connect: { code } },
      ...(pharmacyId && { pharmacy: { connect: { id: pharmacyId } } }),
      ...(branch && { branch: { connect: { id: branch.id } } }),
    },
    update: {},
  });
  console.log(`${code.padEnd(12)} ${email}`);
}

const first = await pharmacy("Demo Pharmacy One", "DEMO-001", ["Colombo", "Kandy"]);
const second = await pharmacy("Demo Pharmacy Two", "DEMO-002", ["Galle"]);

await user("admin@demo.test", "Demo Admin", "SUPER_ADMIN");
await user("owner@one.test", "Demo Owner", "OWNER", first);
await user("manager@one.test", "Demo Manager", "MANAGER", first, "Colombo");
await user("pharmacist@one.test", "Demo Pharmacist", "PHARMACIST", first, "Colombo");
await user("cashier@one.test", "Demo Cashier", "CASHIER", first, "Colombo");
await user("manager.kandy@one.test", "Demo Manager Kandy", "MANAGER", first, "Kandy");
await user("owner@two.test", "Demo Owner Two", "OWNER", second);

console.log("Password for all of them: the SEED_PASSWORD value in .env");
await db.$disconnect();
