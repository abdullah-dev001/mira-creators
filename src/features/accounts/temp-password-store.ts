import { create } from "zustand";

export type TempLogin = { title: string; email: string; password: string };

/**
 * The one-time password lives here, in memory only, so no list or drawer re-render can close its
 * dialog. TempPasswordDialog (app level) shows it and clears it.
 */
export const useTempPassword = create<{
  login: TempLogin | null;
  show: (login: TempLogin) => void;
  clear: () => void;
}>((set) => ({
  login: null,
  show: (login) => set({ login }),
  clear: () => set({ login: null }),
}));
