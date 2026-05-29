"use client";

import { create } from "zustand";

export type AppTheme = "dark" | "light";
export type NotificationState = "processing" | "done" | "error";

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  state: NotificationState;
  createdAt: number;
  read: boolean;
};

type UiStore = {
  theme: AppTheme;
  sidebarPinned: boolean;
  mobileSidebarOpen: boolean;
  notifications: AppNotification[];
  setTheme: (theme: AppTheme) => void;
  setSidebarPinned: (pinned: boolean) => void;
  setMobileSidebarOpen: (open: boolean) => void;
  addNotification: (notification: Omit<AppNotification, "id" | "createdAt" | "read">) => string;
  updateNotification: (id: string, notification: Partial<Omit<AppNotification, "id" | "createdAt">>) => void;
  markNotificationsRead: () => void;
};

export const useUiStore = create<UiStore>((set) => ({
  theme: "dark",
  sidebarPinned: false,
  mobileSidebarOpen: false,
  notifications: [],
  setTheme: (theme) => set({ theme }),
  setSidebarPinned: (sidebarPinned) => set({ sidebarPinned }),
  setMobileSidebarOpen: (mobileSidebarOpen) => set({ mobileSidebarOpen }),
  addNotification: (notification) => {
    const id = `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    set((state) => ({
      notifications: [
        {
          id,
          createdAt: Date.now(),
          read: false,
          ...notification
        },
        ...state.notifications
      ].slice(0, 12)
    }));
    return id;
  },
  updateNotification: (id, notification) =>
    set((state) => ({
      notifications: state.notifications.map((item) =>
        item.id === id
          ? {
              ...item,
              ...notification,
              read: false
            }
          : item
      )
    })),
  markNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((item) => ({ ...item, read: true }))
    }))
}));
