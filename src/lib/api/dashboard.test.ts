import { afterEach, describe, expect, it, vi } from "vitest";
import { getDashboardSummary } from "@/lib/api/dashboard";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getDashboardSummary", () => {
  it("omits an empty warehouse and sends a selected one", async () => {
    const seen: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        seen.push(String(url));
        return new Response("{}", { status: 200 });
      }),
    );
    await getDashboardSummary();
    await getDashboardSummary("");
    await getDashboardSummary("wh/1");
    expect(seen).toEqual([
      "/backend/dashboard/summary",
      "/backend/dashboard/summary",
      "/backend/dashboard/summary?warehouseId=wh%2F1",
    ]);
  });
});
