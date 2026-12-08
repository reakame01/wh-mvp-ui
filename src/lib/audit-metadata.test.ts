import { describe, expect, it } from "vitest";
import { balanceEffects, movementIdList } from "@/lib/audit-metadata";

describe("audit metadata", () => {
  it("returns null without a balance or movement list", () => {
    expect(balanceEffects(null)).toBeNull();
    expect(balanceEffects({ balances: "no" })).toBeNull();
    expect(movementIdList(null)).toBeNull();
    expect(movementIdList({ movementIds: [1, null] })).toBeNull();
  });

  it("fills missing balance fields and keeps string movement ids", () => {
    expect(
      balanceEffects({
        balances: [{ productId: "", before: [], after: { onHand: "1.0000" } }, "row"],
      }),
    ).toEqual([
      {
        productId: "—",
        locationId: "—",
        beforeOnHand: "—",
        beforeReserved: "—",
        afterOnHand: "1.0000",
        afterReserved: "—",
      },
      {
        productId: "—",
        locationId: "—",
        beforeOnHand: "—",
        beforeReserved: "—",
        afterOnHand: "—",
        afterReserved: "—",
      },
    ]);
    expect(movementIdList({ movementIds: ["mov-1", 2, "mov-2"] })).toEqual(["mov-1", "mov-2"]);
  });
});
