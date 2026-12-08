import { SESSION_STORAGE_KEY } from "@/stores/session-store";

export function readStoredRefreshToken(
  storage: Pick<Storage, "getItem"> = localStorage,
): string | null {
  try {
    const raw = storage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as {
      state?: { refreshToken?: string | null };
    };
    return parsed.state?.refreshToken ?? null;
  } catch {
    return null;
  }
}
