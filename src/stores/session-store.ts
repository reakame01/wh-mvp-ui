"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const ALL_WAREHOUSES = "ALL";
export const SESSION_STORAGE_KEY = "wh-mvp.session";

export type PublicUser = {
  id: string;
  email: string;
  fullName: string;
  role: "Admin" | "Manager" | "Staff" | "Viewer";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SessionStatus = "idle" | "restoring" | "ready";

type SessionState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: PublicUser | null;
  permissions: string[];
  warehouseId: string;
  status: SessionStatus;
  setTokens: (tokens: { accessToken: string; refreshToken: string }) => void;
  setProfile: (profile: { user: PublicUser; permissions: string[] }) => void;
  setWarehouseId: (warehouseId: string) => void;
  setStatus: (status: SessionStatus) => void;
  clearSession: () => void;
};

const emptySession = {
  accessToken: null,
  refreshToken: null,
  user: null,
  permissions: [] as string[],
  warehouseId: ALL_WAREHOUSES,
};

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      ...emptySession,
      status: "idle",
      setTokens: (tokens) => set(tokens),
      setProfile: (profile) => set(profile),
      setWarehouseId: (warehouseId) => set({ warehouseId }),
      setStatus: (status) => set({ status }),
      clearSession: () => set(emptySession),
    }),
    {
      name: SESSION_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        permissions: state.permissions,
        warehouseId: state.warehouseId,
      }),
    },
  ),
);
