import { describe, expect, it } from "vitest";
import { readReturnPath } from "@/lib/return-path";

describe("readReturnPath", () => {
  it.each([
    ["", "/"],
    ["?next=", "/"],
    ["?next=/", "/"],
    ["?next=https://evil.example", "/"],
    ["?next=//evil.example", "/"],
    ["?next=/sign-in", "/"],
    ["?next=/sign-in/next", "/"],
  ])("sends %s back to the home page", (search, expected) => {
    expect(readReturnPath(search)).toBe(expected);
  });

  it("keeps an in-app path", () => {
    expect(readReturnPath("?next=/stock/balances")).toBe("/stock/balances");
  });

  it("keeps a path that only starts like the sign-in page", () => {
    expect(readReturnPath("?next=/signin")).toBe("/signin");
  });
});
