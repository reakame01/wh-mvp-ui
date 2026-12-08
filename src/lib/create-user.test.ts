import { describe, expect, it } from "vitest";
import { createUserSchema } from "@/lib/create-user";

describe("createUserSchema", () => {
  it("accepts a trimmed name and one of the four roles", () => {
    const parsed = createUserSchema.safeParse({
      fullName: "  Ada  ",
      email: "ada@warehouse.local",
      password: "long-enough",
      role: "Staff",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.fullName).toBe("Ada");
    }
  });

  it("rejects a blank name, a bad email, a short password, and an unknown role", () => {
    expect(createUserSchema.safeParse({ fullName: " ", email: "ada@warehouse.local", password: "long-enough", role: "Staff" }).success).toBe(false);
    expect(createUserSchema.safeParse({ fullName: "Ada", email: "not-an-email", password: "long-enough", role: "Manager" }).success).toBe(false);
    expect(createUserSchema.safeParse({ fullName: "Ada", email: "ada@warehouse.local", password: "short", role: "Viewer" }).success).toBe(false);
    expect(createUserSchema.safeParse({ fullName: "Ada", email: "ada@warehouse.local", password: "long-enough", role: "Owner" }).success).toBe(false);
  });

  it("accepts a password of exactly 8 characters and every role", () => {
    for (const role of ["Staff", "Manager", "Viewer", "Admin"] as const) {
      expect(
        createUserSchema.safeParse({
          fullName: "Ada",
          email: "ada@warehouse.local",
          password: "12345678",
          role,
        }).success,
      ).toBe(true);
    }
  });
});
