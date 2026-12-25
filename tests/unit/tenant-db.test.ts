import { describe, expect, test } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { scopeArgs } from "@/lib/tenant-db";

const P = "pharmacy-1";

describe("scopeArgs", () => {
  test.each(Object.values(Prisma.ModelName))("%s has a rule", (model) => {
    expect(() => scopeArgs(model, "findMany", undefined, P)).not.toThrow();
  });

  test("keeps the caller's own conditions", () => {
    expect(scopeArgs("Sale", "findMany", { where: { AND: { status: "COMPLETED" }, id: "1" } }, P).where).toEqual({
      id: "1",
      AND: [{ status: "COMPLETED" }, { pharmacyId: P }],
    });
    expect(scopeArgs("SaleItem", "findMany", { where: { sale: { id: "1" } } }, P).where).toEqual({
      sale: { id: "1" },
      AND: [{ sale: { pharmacyId: P } }],
    });
  });

  test("refuses unsafe operations", () => {
    const refuse = (model: string, op: string, args: unknown) =>
      expect(() => scopeArgs(model, op, args, P)).toThrow();
    refuse("Medicine", "update", { data: {} });
    refuse("Pharmacy", "create", { data: {} });
    refuse("SaleItem", "create", { data: {} });
    refuse("Sale", "upsert", {});
    refuse("Sale", "somethingNew", {});
    refuse("Sale", "update", { data: { pharmacyId: "other" } });
    refuse("Sale", "create", { data: { pharmacy: { connect: { id: "other" } } } });
  });
});
