import { create } from "zustand";

type Theme = "dark" | "light";

type UiState = {
  theme: Theme;
  sidebarOpen: boolean;
  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
};

/** Small UI state for the logged-in area. Dark is the app default (D-13). */
export const useUiStore = create<UiState>()((set) => ({
  theme: "dark",
  sidebarOpen: true,
  setTheme: (theme) => set({ theme }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
