import { db } from "./db";

type Args = Record<string, unknown>;

/** Tables with their own pharmacy_id column. */
const OWNED = new Set([
  "PharmacyBranch", "User", "AuditLog", "Product", "Inventory", "Batch", "StockMovement",
  "Supplier", "Purchase", "Prescription", "AiProcessing", "InventoryMigration", "Sale",
  "Invoice", "SaleReturn", "StockTransfer",
]);

/** Tables that reach the pharmacy through a parent row. */
const PARENT: Record<string, string> = {
  PurchaseItem: "purchase",
  PrescriptionItem: "prescription",
  MigrationRecord: "migration",
  SaleItem: "sale",
  Payment: "sale",
  SaleReturnItem: "saleReturn",
  StockTransferItem: "transfer",
  Session: "user",
  AlertEmail: "user",
};

/** Shared by all pharmacies: read only here. */
const SHARED = new Set(["Medicine", "Role"]);

const READS = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany",
  "count", "aggregate", "groupBy",
]);
const CHANGES = new Set(["update", "updateMany", "updateManyAndReturn", "delete", "deleteMany"]);
const CREATES = new Set(["create", "createMany", "createManyAndReturn"]);

function pharmacyFilter(model: string, pharmacyId: string): Args {
  if (model === "Pharmacy") return { id: pharmacyId };
  if (OWNED.has(model)) return { pharmacyId };
  const parent = PARENT[model];
  if (parent) return { [parent]: { pharmacyId } };
  throw new Error(`${model} is not available through the tenant client`);
}

/** Adds the pharmacy to every query, so forgetting a filter cannot leak data. */
export function scopeArgs(model: string, operation: string, input: unknown, pharmacyId: string): Args {
  const args = (input ?? {}) as Args;
  if (SHARED.has(model)) {
    if (READS.has(operation)) return args;
    throw new Error(`${model} is read-only for a pharmacy`);
  }

  if (READS.has(operation) || CHANGES.has(operation)) {
    const data = args.data as Args | undefined;
    if (data && ("pharmacyId" in data || "pharmacy" in data)) {
      throw new Error("A record cannot be moved to another pharmacy");
    }
    const where = (args.where ?? {}) as Args;
    const and = where.AND === undefined ? [] : [where.AND].flat();
    return { ...args, where: { ...where, AND: [...and, pharmacyFilter(model, pharmacyId)] } };
  }

  if (CREATES.has(operation) && OWNED.has(model)) {
    const own = (row: Args) => {
      if ("pharmacy" in row) throw new Error("Set pharmacyId, not the pharmacy relation");
      return { ...row, pharmacyId };
    };
    const data = args.data as Args | Args[];
    return { ...args, data: Array.isArray(data) ? data.map(own) : own(data) };
  }

  // Child rows are created through their parent; upsert is not supported.
  throw new Error(`${operation} on ${model} is not allowed through the tenant client`);
}

export function tenantDb(pharmacyId: string) {
  return db.$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          return query(scopeArgs(model, operation, args, pharmacyId) as typeof args);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof tenantDb>;
