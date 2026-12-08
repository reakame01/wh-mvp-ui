import {
  useSessionStore,
  type PublicUser,
} from "@/stores/session-store";

export const API_PREFIX = "/backend";

const LOGIN_PATH = "/auth/login";
const REFRESH_PATH = "/auth/refresh";

export type StockHoldDetails = {
  onHand: string;
  reserved: string;
  inTransit: string;
};

export type OpenPurchaseOrderDetails = {
  count: number;
  purchaseOrderIds: string[];
};

export type ApiErrorDetails = StockHoldDetails | OpenPurchaseOrderDetails;

export type ApiErrorBody = {
  status: number;
  code?: string;
  message: string;
  details?: ApiErrorDetails;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: ApiErrorDetails;

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.name = "ApiError";
    this.status = body.status;
    this.code = body.code;
    this.details = body.details;
  }
}

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
};

export type MeResponse = PublicUser & {
  permissions: string[];
};

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
  idempotencyKey?: string;
};

let refreshFlight: Promise<string | null> | null = null;

export function createIdempotencyKey(): string {
  return crypto.randomUUID();
}

function rememberTokens(tokens: AuthTokens) {
  useSessionStore.getState().setTokens({
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  });
}

async function exchangeRefreshToken(refreshToken: string): Promise<AuthTokens> {
  return apiRequest<AuthTokens>(REFRESH_PATH, {
    method: "POST",
    auth: false,
    body: { refreshToken },
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  retried = false,
): Promise<T> {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (options.idempotencyKey) {
    headers.set("Idempotency-Key", options.idempotencyKey);
  }
  const sendAuth = options.auth !== false;
  if (sendAuth) {
    const accessToken = useSessionStore.getState().accessToken;
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError({ status: 0, message: "Network request failed" });
  }

  if (
    response.status === 401 &&
    sendAuth &&
    !retried &&
    path !== LOGIN_PATH &&
    path !== REFRESH_PATH
  ) {
    const nextAccessToken = await refreshAccessToken();
    if (nextAccessToken) {
      return apiRequest<T>(path, options, true);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(readError(response.status, payload));
  }
  return payload as T;
}

export async function signIn(email: string, password: string): Promise<void> {
  const tokens = await apiRequest<AuthTokens>(LOGIN_PATH, {
    method: "POST",
    auth: false,
    body: { email, password },
  });
  rememberTokens(tokens);
  try {
    await loadProfile();
  } catch (error) {
    useSessionStore.getState().clearSession();
    throw error;
  }
}

export async function signOut(): Promise<void> {
  const refreshToken = useSessionStore.getState().refreshToken;
  try {
    await apiRequest<void>("/auth/logout", {
      method: "POST",
      body: refreshToken ? { refreshToken } : {},
    });
  } catch {
    // The browser session ends even when the API is unreachable.
  }
  useSessionStore.getState().clearSession();
}

let restoreFlight: Promise<boolean> | null = null;

export function restoreSession(): Promise<boolean> {
  restoreFlight ??= restoreSessionOnce().finally(() => {
    restoreFlight = null;
  });
  return restoreFlight;
}

async function restoreSessionOnce(): Promise<boolean> {
  const refreshToken = useSessionStore.getState().refreshToken;
  if (!refreshToken) {
    return false;
  }
  try {
    const tokens = await exchangeRefreshToken(refreshToken);
    rememberTokens(tokens);
    await loadProfile();
    return true;
  } catch {
    if (useSessionStore.getState().refreshToken === refreshToken) {
      useSessionStore.getState().clearSession();
    }
    return useSessionStore.getState().accessToken !== null;
  }
}

async function loadProfile(): Promise<void> {
  const me = await apiRequest<MeResponse>("/auth/me");
  const { permissions, ...user } = me;
  useSessionStore.getState().setProfile({ user, permissions });
}

async function refreshAccessToken(): Promise<string | null> {
  refreshFlight ??= refreshOnce().finally(() => {
    refreshFlight = null;
  });
  return refreshFlight;
}

async function refreshOnce(): Promise<string | null> {
  const refreshToken = useSessionStore.getState().refreshToken;
  if (!refreshToken) {
    useSessionStore.getState().clearSession();
    return null;
  }
  try {
    const tokens = await exchangeRefreshToken(refreshToken);
    rememberTokens(tokens);
    return tokens.accessToken;
  } catch {
    if (useSessionStore.getState().refreshToken === refreshToken) {
      useSessionStore.getState().clearSession();
    }
    return useSessionStore.getState().accessToken;
  }
}

function readError(status: number, payload: unknown): ApiErrorBody {
  if (!payload || typeof payload !== "object") {
    return { status, message: "Request failed" };
  }
  const body = payload as { code?: unknown; message?: unknown };
  const message = Array.isArray(body.message)
    ? body.message.filter((item) => typeof item === "string").join(", ")
    : typeof body.message === "string"
      ? body.message
      : "Request failed";
  return {
    status,
    code: typeof body.code === "string" ? body.code : undefined,
    message,
    details: readDetails(payload),
  };
}

function readDetails(payload: object): ApiErrorDetails | undefined {
  const details = (payload as { details?: unknown }).details;
  if (!details || typeof details !== "object") {
    return undefined;
  }
  const value = details as Record<string, unknown>;
  if (
    typeof value.onHand === "string" &&
    typeof value.reserved === "string" &&
    typeof value.inTransit === "string"
  ) {
    return {
      onHand: value.onHand,
      reserved: value.reserved,
      inTransit: value.inTransit,
    };
  }
  if (typeof value.count === "number" && Array.isArray(value.purchaseOrderIds)) {
    return {
      count: value.count,
      purchaseOrderIds: value.purchaseOrderIds.filter(
        (id): id is string => typeof id === "string",
      ),
    };
  }
  return undefined;
}
