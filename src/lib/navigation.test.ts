import { describe, expect, it } from "vitest";
import { isNavActive, visibleNavGroups } from "@/lib/navigation";

describe("navigation", () => {
  it("hides audit, users, and the empty governance group", () => {
    const labels = visibleNavGroups([]).map((group) => group.label ?? "home");
    const items = visibleNavGroups([]).flatMap((group) => group.items.map((item) => item.label));
    expect(labels).not.toContain("Governance");
    expect(items).not.toContain("Audit log");
    expect(items).not.toContain("Users");
    expect(items).toContain("Dashboard");

    const allowed = visibleNavGroups(["audit:read", "users:write"]).flatMap((group) =>
      group.items.map((item) => item.label),
    );
    expect(allowed).toContain("Audit log");
    expect(allowed).toContain("Users");
  });

  it("treats the home link as exact and other links as a section", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/", "/stock/balances")).toBe(false);
    expect(isNavActive("/stock/balances", "/stock/balances")).toBe(true);
    expect(isNavActive("/stock/balances", "/stock/balances/p")).toBe(true);
    expect(isNavActive("/stock/balances", "/stock/balances-extra")).toBe(false);
  });

  it("keeps governance when only one of its permissions is granted", () => {
    const labels = visibleNavGroups(["audit:read"]).flatMap((group) =>
      group.items.map((item) => item.label),
    );
    expect(labels).toContain("Audit log");
    expect(labels).not.toContain("Users");
  });
});
