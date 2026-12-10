/// <reference types="vite/client" />


interface ClipboardImageData {
  width: number;
  height: number;
  data: number[];
}

interface Goose2FA {
  loadAccounts: () => import("./lib/types").AccountData[];
  saveAccounts: (accounts: import("./lib/types").AccountData[]) => boolean;
  loadGroups: () => import("./lib/types").VaultGroup[];
  saveGroups: (groups: import("./lib/types").VaultGroup[]) => boolean;
  copyText: (text: string) => void;
  clearClipboardTextIfUnchanged?: (text: string) => void;
  showNotification: (text: string) => void;
  readClipboardImage: () => ClipboardImageData | null;
  readClipboardText: () => string;
  captureScreen: (callback: (base64: string | null) => void) => boolean;
  hideWindow: () => void;
  showWindow: () => void;
  saveToFile?: (content: string, defaultName: string) => boolean;
  readFromFile?: () => string | null;
  getDefaultSyncPath?: () => string;
  getLegacySyncRecovery?: (currentPath: string) => string;
  selectSyncPath?: (mode?: "existing" | "new") => string | null;
  /** 解析到真实文件/真实父目录，避免同一文件出现两把锁 */
  resolveSyncPath?: (path: string) => string;
  /** 用户显式清理残留锁文件（锁从不按时间自动清理） */
  clearSyncLock?: (lockPath: string) => boolean;
  readSyncFile?: (path: string) => import("./platform/types").SyncFileRead;
  readSyncFileAsync?: (path: string) => Promise<import("./platform/types").SyncFileRead>;
  writeSyncFile?: (
    path: string,
    content: string,
    lockPath: string,
    expectedContent: string | null,
    createOnly?: boolean,
  ) => import("./platform/types").SyncFileWrite;
  writeSyncFileAsync?: (
    path: string,
    content: string,
    lockPath: string,
    expectedContent: string | null,
    createOnly?: boolean,
  ) => Promise<import("./platform/types").SyncFileWrite>;
  /** 接管 uTools 主搜索框作为子输入框 */
  setSubInput?: (
    handler: (text: string) => void,
    placeholder: string,
    initial?: string,
  ) => boolean;
  removeSubInput?: () => void;
  /** 隐藏主窗口并粘贴到上一个聚焦窗口 */
  pasteText?: (text: string) => boolean;
  /** 隐藏主窗口并模拟键盘输入（粘贴被拒时的兜底） */
  typeString?: (text: string) => boolean;
  /** 退出当前插件回到 uTools 主搜索框 */
  outPlugin?: () => void;
  /** 读取运行环境的系统版本与 CPU 架构（用于匿名遥测信封） */
  getSystemInfo?: () => { osVersion: string; arch: string };
}

interface Window {
  goose2fa?: Goose2FA;
  utools?: Record<string, unknown>;
}
