import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiBaseUrl } from "@/lib/env";

describe("getApiBaseUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses localhost when the variable is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    expect(getApiBaseUrl()).toBe("http://localhost:3000");
  });

  it("drops a trailing slash from a configured origin", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.example/ ");
    expect(getApiBaseUrl()).toBe("http://api.example");
  });
});
