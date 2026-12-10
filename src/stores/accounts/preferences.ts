import { canEditVault } from "./write-guard";
import { normalizeGroupOrder } from "@/lib/groups";
import { applyAccentColor, DEFAULT_ACCENT_COLOR, normalizeAccentColor, type AccentColor } from "@/lib/accent-color";
import type { SyncPreferences } from "@/lib/data-transfer";
import type { AccountsState, StoreGet, StoreSet, StoreServices, ViewMode } from "./store-types";

export const VIEW_MODE_KEY = "goose-2fa-view";
export const GROUP_KEY = "goose-2fa-group";
const GROUP_ORDER_KEY = "goose-2fa-group-order";
export const ACCENT_COLOR_KEY = "goose-2fa-accent";
export const SYNC_ENABLED_KEY = "goose-2fa-sync-enabled";
export const SYNC_PATH_KEY = "goose-2fa-sync-path";
/** 旧版分组曾落在 localStorage；迁移到平台存储后删除 */
export const LEGACY_GROUPS_KEY = "goose-2fa-groups";
/** 兼容旧 issuer 侧栏选中，读取一次后清除 */
export const LEGACY_CATEGORY_KEY = "goose-2fa-category";

export function loadViewMode(): ViewMode {
  const stored = localStorage.getItem(VIEW_MODE_KEY);
  if (stored === "compact" || stored === "list" || stored === "grid") return stored;
  return "compact";
}

export function loadSelectedGroup(): string | null {
  const stored = localStorage.getItem(GROUP_KEY);
  if (stored) return stored;
  // 旧分类键不再映射到一级分组，直接丢弃以免脏状态
  if (localStorage.getItem(LEGACY_CATEGORY_KEY)) {
    localStorage.removeItem(LEGACY_CATEGORY_KEY);
  }
  return null;
}

export function loadAccentColor(): AccentColor {
  return normalizeAccentColor(localStorage.getItem(ACCENT_COLOR_KEY) ?? DEFAULT_ACCENT_COLOR);
}

export function loadGroupOrder(): string[] {
  try {
    return normalizeGroupOrder(JSON.parse(localStorage.getItem(GROUP_ORDER_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveGroupOrder(order: string[]): void {
  localStorage.setItem(GROUP_ORDER_KEY, JSON.stringify(order));
}

export function snapshotPreferences(state: AccountsState): SyncPreferences {
  return {
    viewMode: state.viewMode,
    selectedGroup: state.selectedGroup,
    groupOrder: state.groupOrder,
    accentColor: state.accentColor,
    isDark: state.isDark,
    isThemeLocked: state.isThemeLocked,
  };
}

export function applyFilePreferences(preferences: SyncPreferences): SyncPreferences & { groupOrder: string[] } {
  const next = { ...preferences, groupOrder: normalizeGroupOrder(preferences.groupOrder) };
  saveGroupOrder(next.groupOrder);
  if (!next.isThemeLocked) next.isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  localStorage.setItem(VIEW_MODE_KEY, next.viewMode);
  localStorage.setItem(ACCENT_COLOR_KEY, next.accentColor);
  if (next.isThemeLocked) localStorage.setItem("goose-2fa-dark", String(next.isDark));
  else localStorage.removeItem("goose-2fa-dark");
  applyAccentColor(next.accentColor);
  document.documentElement.classList.toggle("dark", next.isDark);
  return next;
}

const PREFERENCE_SYNC_DEBOUNCE_MS = 150;

export function createPreferenceActions(set: StoreSet, get: StoreGet, services: StoreServices): Pick<AccountsState, "setViewMode" | "setSelectedGroup" | "setAccentColor" | "setSearchQuery" | "setShowAddForm" | "setShowDataTransfer" | "setShowTrash" | "setNotice" | "toggleDark" | "toggleThemeLock" | "setThemeMode" | "syncSystemDark" | "setEditMode"> {
  return {
    setViewMode: (mode) => {
      if (!canEditVault(get()) || get().viewMode === mode) return;
      localStorage.setItem(VIEW_MODE_KEY, mode);
      set({ viewMode: mode });
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    setSelectedGroup: (groupId) => {
      if (!canEditVault(get()) || get().selectedGroup === groupId) return;
      if (groupId) localStorage.setItem(GROUP_KEY, groupId);
      else localStorage.removeItem(GROUP_KEY);
      set({ selectedGroup: groupId });
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    setAccentColor: (accentColor) => {
      if (!canEditVault(get())) return;
      const normalized = normalizeAccentColor(accentColor);
      if (get().accentColor === normalized) return;
      localStorage.setItem(ACCENT_COLOR_KEY, normalized);
      applyAccentColor(normalized);
      set({ accentColor: normalized });
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    setSearchQuery: (searchQuery) => {
      set({ searchQuery });
    },

    setShowAddForm: (showAddForm) => set({ showAddForm, notice: null }),

    setNotice: (notice) => set({ notice }),

    setShowDataTransfer: (showDataTransfer) => set({ showDataTransfer, notice: null }),

    setShowTrash: (showTrash) => set({ showTrash, notice: null }),

    toggleDark: () => {
      if (!canEditVault(get())) return;
      const next = !get().isDark;
      localStorage.setItem("goose-2fa-dark", String(next));
      document.documentElement.classList.toggle("dark", next);
      set({ isDark: next, isThemeLocked: true });
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    toggleThemeLock: () => {
      if (!canEditVault(get())) return;
      if (get().isThemeLocked) {
        localStorage.removeItem("goose-2fa-dark");
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        document.documentElement.classList.toggle("dark", systemDark);
        set({ isThemeLocked: false, isDark: systemDark });
      } else {
        localStorage.setItem("goose-2fa-dark", String(get().isDark));
        set({ isThemeLocked: true });
      }
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    setThemeMode: (mode) => {
      if (!canEditVault(get())) return;
      if (mode === "system") {
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        const unchanged = !get().isThemeLocked && get().isDark === systemDark;
        localStorage.removeItem("goose-2fa-dark");
        document.documentElement.classList.toggle("dark", systemDark);
        if (unchanged) return;
        set({ isThemeLocked: false, isDark: systemDark });
      } else {
        const isDark = mode === "dark";
        const unchanged = get().isThemeLocked && get().isDark === isDark;
        localStorage.setItem("goose-2fa-dark", String(isDark));
        document.documentElement.classList.toggle("dark", isDark);
        if (unchanged) return;
        set({ isThemeLocked: true, isDark });
      }
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    syncSystemDark: (isDark) => {
      if (get().isDark === isDark) return;
      document.documentElement.classList.toggle("dark", isDark);
      set({ isDark });
      services.scheduleSync(PREFERENCE_SYNC_DEBOUNCE_MS);
    },

    setEditMode: (editMode) => set({ editMode })
  };
}
