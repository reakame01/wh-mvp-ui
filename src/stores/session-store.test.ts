import { beforeEach, describe, expect, it } from "vitest";
import { ALL_WAREHOUSES, SESSION_STORAGE_KEY, useSessionStore } from "@/stores/session-store";

describe("session store", () => {
  beforeEach(async () => {
    localStorage.clear();
    await useSessionStore.persist.rehydrate();
    useSessionStore.getState().clearSession();
  });

  it("persists the warehouse and tokens and leaves status out", () => {
    useSessionStore.getState().setStatus("ready");
    useSessionStore.getState().setTokens({ accessToken: "access", refreshToken: "refresh" });
    useSessionStore.getState().setWarehouseId("wh-1");

    const stored = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}") as {
      state: Record<string, unknown>;
    };
    expect(stored.state).toMatchObject({
      accessToken: "access",
      refreshToken: "refresh",
      warehouseId: "wh-1",
    });
    expect(stored.state.status).toBeUndefined();
  });

  it("resets the warehouse to all warehouses", () => {
    useSessionStore.getState().setWarehouseId("wh-1");
    useSessionStore.getState().setTokens({ accessToken: "access", refreshToken: "refresh" });
    useSessionStore.getState().clearSession();
    expect(useSessionStore.getState().warehouseId).toBe(ALL_WAREHOUSES);
    expect(useSessionStore.getState().accessToken).toBeNull();
    expect(useSessionStore.getState().permissions).toEqual([]);
  });
});
