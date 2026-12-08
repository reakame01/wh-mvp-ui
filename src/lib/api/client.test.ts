import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicUser } from "@/stores/session-store";

const user: PublicUser = {
  id: "user-1",
  email: "ada@warehouse.local",
  fullName: "Ada",
  role: "Admin",
  isActive: true,
  createdAt: "2026-12-08T00:00:00.000Z",
  updatedAt: "2026-12-08T00:00:00.000Z",
};

const tokens = {
  accessToken: "next-access",
  refreshToken: "next-refresh",
  user,
};

function json(status: number, body: unknown): Response {
  if (status === 204) {
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function header(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers).get(name);
}

async function loadClient() {
  localStorage.clear();
  vi.resetModules();
  const session = await import("@/stores/session-store");
  const client = await import("@/lib/api/client");
  await session.useSessionStore.persist.rehydrate();
  session.useSessionStore.getState().clearSession();
  return { ...session, ...client };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("apiRequest", () => {
  it("sends JSON, an idempotency key, and the bearer token", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "access", refreshToken: "refresh" });
    const fetchMock = vi.fn(async () => json(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/purchase-orders", {
      method: "POST",
      body: { supplierId: "s" },
      idempotencyKey: "key-1",
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/backend/purchase-orders");
    expect(header(init, "Content-Type")).toBe("application/json");
    expect(header(init, "Idempotency-Key")).toBe("key-1");
    expect(header(init, "Authorization")).toBe("Bearer access");
    expect(init.method).toBe("POST");
  });

  it("omits the content type and the token when the call is anonymous", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "access", refreshToken: "refresh" });
    const fetchMock = vi.fn(async () => json(204, null));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/auth/login", { auth: false })).resolves.toBeUndefined();
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe("GET");
    expect(header(init, "Authorization")).toBeNull();
    expect(header(init, "Content-Type")).toBeNull();
  });

  it("turns a network failure into status 0", async () => {
    const { apiRequest } = await loadClient();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    await expect(apiRequest("/products")).rejects.toMatchObject({
      status: 0,
      message: "Network request failed",
    });
  });

  it("joins string error messages and keeps stock or purchase-order details", async () => {
    const { apiRequest } = await loadClient();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json(409, {
          message: ["On hold", 12, "still"],
          code: "STOCK_INSUFFICIENT",
          details: { onHand: "1.0000", reserved: "1.0000", inTransit: "0.0000" },
        }),
      )
      .mockResolvedValueOnce(
        json(409, {
          message: { text: "no" },
          code: 12,
          details: { count: 2, purchaseOrderIds: ["po-1", 9] },
        }),
      )
      .mockResolvedValueOnce(json(400, { details: { count: "2" } }))
      .mockResolvedValueOnce(new Response("nope", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/stock/adjustments")).rejects.toMatchObject({
      status: 409,
      code: "STOCK_INSUFFICIENT",
      message: "On hold, still",
      details: { onHand: "1.0000", reserved: "1.0000", inTransit: "0.0000" },
    });
    await expect(apiRequest("/products/p")).rejects.toMatchObject({
      message: "Request failed",
      code: undefined,
      details: { count: 2, purchaseOrderIds: ["po-1"] },
    });
    await expect(apiRequest("/products/p")).rejects.toMatchObject({
      message: "Request failed",
      details: undefined,
    });
    await expect(apiRequest("/products/p")).rejects.toMatchObject({ message: "Request failed" });
    fetchMock.mockResolvedValueOnce(json(400, { message: [] }));
    await expect(apiRequest("/products/p")).rejects.toMatchObject({ message: "" });
  });

  it("refreshes once for parallel 401 responses and retries with the new token", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    let resourceCalls = 0;
    let refreshCalls = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).endsWith("/auth/refresh")) {
          refreshCalls += 1;
          return json(200, tokens);
        }
        resourceCalls += 1;
        if (resourceCalls <= 2) {
          await gate;
          return json(401, { message: "expired" });
        }
        return json(200, { ok: true });
      }),
    );

    const pending = Promise.all([
      apiRequest("/stock/balances"),
      apiRequest("/stock/movements"),
    ]);
    await vi.waitFor(() => expect(resourceCalls).toBe(2));
    release();
    await expect(pending).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(refreshCalls).toBe(1);
  });

  it("does not refresh a login, a refresh, an anonymous call, or a second 401", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    const fetchMock = vi.fn(async () => json(401, { message: "expired" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      apiRequest("/auth/refresh", { method: "POST", auth: false, body: {} }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(apiRequest("/products", { auth: false })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not refresh a second time when the retry is still unauthorized", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    const responses = [
      json(401, { message: "expired" }),
      json(200, tokens),
      json(401, { message: "still" }),
    ];
    const fetchMock = vi.fn(async () => responses.shift() ?? json(500, { message: "extra" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/products")).rejects.toMatchObject({ status: 401, message: "still" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps a replaced refresh token when the refresh itself fails", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    let resourceCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).endsWith("/auth/refresh")) {
          useSessionStore.setState({ refreshToken: "replaced", accessToken: "kept" });
          return json(500, { message: "down" });
        }
        resourceCalls += 1;
        return resourceCalls === 1 ? json(401, { message: "expired" }) : json(200, { ok: true });
      }),
    );

    await expect(apiRequest("/products")).resolves.toEqual({ ok: true });
    expect(useSessionStore.getState().refreshToken).toBe("replaced");
    expect(useSessionStore.getState().accessToken).toBe("kept");
  });

  it("clears the session when refresh fails and the token is unchanged", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        String(url).endsWith("/auth/refresh")
          ? json(500, { message: "down" })
          : json(401, { message: "expired" }),
      ),
    );

    await expect(apiRequest("/products")).rejects.toMatchObject({ status: 401 });
    expect(useSessionStore.getState().accessToken).toBeNull();
  });

  it("clears the session when a 401 arrives with no refresh token", async () => {
    const { apiRequest, useSessionStore } = await loadClient();
    useSessionStore.setState({ accessToken: "old", refreshToken: null });
    vi.stubGlobal("fetch", vi.fn(async () => json(401, { message: "expired" })));
    await expect(apiRequest("/products")).rejects.toMatchObject({ status: 401 });
    expect(useSessionStore.getState().accessToken).toBeNull();
  });
});

describe("signIn, signOut, and restoreSession", () => {
  it("stores the profile after sign-in and clears it when the profile call fails", async () => {
    const { signIn, useSessionStore } = await loadClient();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, tokens))
      .mockResolvedValueOnce(json(200, { ...user, permissions: ["stock:read"] }))
      .mockResolvedValueOnce(json(200, tokens))
      .mockResolvedValueOnce(json(500, { message: "profile down" }));
    vi.stubGlobal("fetch", fetchMock);

    await signIn("ada@warehouse.local", "password");
    expect(useSessionStore.getState().user?.email).toBe(user.email);
    expect(useSessionStore.getState().permissions).toEqual(["stock:read"]);

    await expect(signIn("ada@warehouse.local", "password")).rejects.toMatchObject({ status: 500 });
    expect(useSessionStore.getState().accessToken).toBeNull();
  });

  it("clears the session even when logout fails", async () => {
    const { signOut, useSessionStore } = await loadClient();
    useSessionStore.getState().setTokens({ accessToken: "access", refreshToken: "refresh" });
    let attempt = 0;
    const fetchMock = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("offline");
      }
      return json(204, null);
    });
    vi.stubGlobal("fetch", fetchMock);
    await signOut();
    expect(useSessionStore.getState().refreshToken).toBeNull();

    useSessionStore.getState().setTokens({ accessToken: "access", refreshToken: "refresh" });
    await signOut();
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ refreshToken: "refresh" });
  });

  it("restores a profile, and leaves a replaced token in place when restore fails", async () => {
    const { restoreSession, useSessionStore } = await loadClient();
    await expect(restoreSession()).resolves.toBe(false);

    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(json(200, tokens))
        .mockResolvedValueOnce(json(200, { ...user, permissions: ["stock:read"] })),
    );
    await expect(restoreSession()).resolves.toBe(true);
    expect(useSessionStore.getState().permissions).toEqual(["stock:read"]);

    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        useSessionStore.setState({ refreshToken: "replaced", accessToken: "kept" });
        return json(500, { message: "down" });
      }),
    );
    await expect(restoreSession()).resolves.toBe(true);
    expect(useSessionStore.getState().refreshToken).toBe("replaced");

    useSessionStore.getState().setTokens({ accessToken: "old", refreshToken: "refresh" });
    vi.stubGlobal("fetch", vi.fn(async () => json(500, { message: "down" })));
    await expect(restoreSession()).resolves.toBe(false);
    expect(useSessionStore.getState().accessToken).toBeNull();
  });

  it("signs out with an empty body when there is no refresh token", async () => {
    const { signOut, useSessionStore } = await loadClient();
    useSessionStore.setState({ accessToken: "access", refreshToken: null });
    const fetchMock = vi.fn(async () => json(204, null));
    vi.stubGlobal("fetch", fetchMock);
    await signOut();
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({});
  });
});
