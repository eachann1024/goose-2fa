import type { SyncSnapshot } from "@/lib/data-transfer";
import type { AccountData, VaultGroup } from "@/lib/types";
import { SYNC_PATH_KEY } from "./preferences";
import type { StoreGet, StoreSet, StoreRuntime, StoreServices } from "./store-types";

/**
 * 只挑出旧文件里没有、且在旧文件最后写入之后才新建的条目；
 * 旧缓存里早已删掉的条目创建时间更早，不会被带回来。
 */
export function pickNewerEntries(current: SyncSnapshot, legacy: SyncSnapshot, since: number): { accounts: AccountData[]; groups: VaultGroup[] } {
  const knownAccounts = new Set([...legacy.accounts, ...legacy.trash].map((account) => account.id));
  const knownGroups = new Set(legacy.groups.map((group) => group.id));
  const accounts = current.accounts.filter((account) => !knownAccounts.has(account.id) && account.createdAt > since);
  const referenced = new Set(accounts.map((account) => account.groupId).filter(Boolean));
  const groups = current.groups.filter((group) => !knownGroups.has(group.id)
    && (group.createdAt > since || referenced.has(group.id)));
  return { accounts, groups };
}

/**
 * 0.1.64 把默认数据文件从文稿目录挪走后，部分用户被引导到新的空文件，只载入了旧缓存。
 * 旧文稿文件仍在时切回旧文件，并把在新文件里新建的条目并回去。返回 true 表示已接管本次加载。
 */
export async function recoverLegacySource(set: StoreSet, get: StoreGet, runtime: StoreRuntime, services: StoreServices, currentPath: string): Promise<boolean> {
  const legacyPath = runtime.platform.getLegacySyncRecovery?.(currentPath) ?? "";
  if (!legacyPath) return false;
  const epoch = runtime.syncEpoch;
  const legacy = await services.readSyncSource(legacyPath);
  if (legacy.status !== "ok") return false;
  const current = await services.readSyncSource(currentPath);
  if (epoch !== runtime.syncEpoch || get().syncPath !== currentPath) return true;

  localStorage.setItem(SYNC_PATH_KEY, legacyPath);
  runtime.lastSyncFingerprint = null;
  runtime.syncBaseline = null;
  runtime.syncEpoch += 1;
  services.stopSyncWatch();
  set({ syncPath: legacyPath });
  const extra = current.status === "ok"
    ? pickNewerEntries(current.snapshot, legacy.snapshot, legacy.mtimeMs)
    : { accounts: [], groups: [] };
  services.applySourceSnapshot(legacyPath, legacy, {
    status: "success", error: null, notice: "已找回更新前的数据。",
  });
  if (extra.accounts.length || extra.groups.length) {
    const state = get();
    set({ accounts: [...state.accounts, ...extra.accounts], groups: [...state.groups, ...extra.groups] });
    services.scheduleSync();
  }
  return true;
}
