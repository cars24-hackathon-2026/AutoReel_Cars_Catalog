import { create } from "zustand";

interface AuthState {
  isAuthenticated: boolean;
  login: (username: string, password: string) => boolean;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: typeof window !== "undefined" ? localStorage.getItem("auth_token") === "authenticated" : false,
  login: (username: string, password: string) => {
    if (username === "admin" && password === "password") {
      localStorage.setItem("auth_token", "authenticated");
      set({ isAuthenticated: true });
      return true;
    }
    return false;
  },
  logout: () => {
    localStorage.removeItem("auth_token");
    set({ isAuthenticated: false });
  }
}));
