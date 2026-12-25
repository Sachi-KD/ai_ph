import type { RoleCode } from "@/generated/prisma/enums";

/** The table in section 3 of docs/SYSTEM_DESIGN.md. */
export const PERMISSIONS = {
  "pharmacies.manage": ["SUPER_ADMIN"],
  "medicines.manage": ["SUPER_ADMIN"],
  "users.manageAll": ["SUPER_ADMIN"],
  "audit.viewAll": ["SUPER_ADMIN"],
  "reports.viewAll": ["SUPER_ADMIN"],
  "users.manage": ["OWNER"],
  "settings.manage": ["OWNER"],
  "audit.view": ["OWNER"],
  "catalogue.view": ["OWNER", "MANAGER", "PHARMACIST", "CASHIER"],
  "catalogue.edit": ["OWNER", "MANAGER"],
  "stock.view": ["OWNER", "MANAGER", "PHARMACIST", "CASHIER"],
  "batches.view": ["OWNER", "MANAGER", "PHARMACIST"],
  "stock.edit": ["OWNER", "MANAGER"],
  "purchases.manage": ["OWNER", "MANAGER"],
  "transfers.manage": ["OWNER", "MANAGER"],
  "prescriptions.upload": ["PHARMACIST", "CASHIER"],
  "prescriptions.type": ["PHARMACIST"],
  "prescriptions.approve": ["PHARMACIST"],
  "prescriptions.closeBalance": ["PHARMACIST"],
  "sales.complete": ["PHARMACIST", "CASHIER"],
  "sales.chooseBatch": ["PHARMACIST"],
  "sales.exchange": ["OWNER", "MANAGER", "PHARMACIST"],
  "migration.run": ["OWNER", "MANAGER"],
  "reports.view": ["OWNER", "MANAGER"],
} as const satisfies Record<string, readonly RoleCode[]>;

export type Permission = keyof typeof PERMISSIONS;

export const can = (role: RoleCode, permission: Permission) =>
  (PERMISSIONS[permission] as readonly RoleCode[]).includes(role);

export const ROLE_LABELS: Record<RoleCode, string> = {
  SUPER_ADMIN: "Super Admin",
  OWNER: "Owner",
  MANAGER: "Manager",
  PHARMACIST: "Pharmacist",
  CASHIER: "Cashier",
};
