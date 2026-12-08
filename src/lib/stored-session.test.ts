import { describe, expect, it } from "vitest";
import { SESSION_STORAGE_KEY } from "@/stores/session-store";
import { readStoredRefreshToken } from "@/lib/stored-session";

describe("readStoredRefreshToken", () => {
  it("returns null when nothing is stored", () => {
    expect(readStoredRefreshToken({ getItem: () => null })).toBeNull();
  });

  it("returns the persisted refresh token", () => {
    const raw = JSON.stringify({ state: { refreshToken: "refresh-1" } });
    expect(
      readStoredRefreshToken({
        getItem: (key) => (key === SESSION_STORAGE_KEY ? raw : null),
      }),
    ).toBe("refresh-1");
  });

  it("returns null for malformed JSON or a missing token", () => {
    expect(readStoredRefreshToken({ getItem: () => "{" })).toBeNull();
    expect(readStoredRefreshToken({ getItem: () => JSON.stringify({ state: {} }) })).toBeNull();
    expect(
      readStoredRefreshToken({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBeNull();
  });
});
