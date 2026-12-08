import { version } from "../../package.json";
import {
  getTelemetryConsent,
  initTelemetry,
  isTelemetryEnabled,
  needsTelemetryConsent,
  setTelemetryEnabled,
  subscribeTelemetry,
  TELEMETRY_DISCLOSURE,
  telemetryPreview,
  track,
  trackError,
} from "./telemetry";

export const PRIVACY_POLICY_URL = "https://goose.cooool.top/privacy/";

export type TelemetryModule =
  | "main"
  | "loading"
  | "quick"
  | "trash"
  | "transfer"
  | "add"
  | "detail"
  | "privacy"
  | "feedback";

let initialized = false;
let currentModule: TelemetryModule = "main";
let openedOnce = false;

function cleanupLegacyTelemetryStorage() {
  if (typeof window === "undefined") return;
  try {
    const db = (window as { utools?: { dbStorage?: { removeItem?: (key: string) => void } } }).utools?.dbStorage;
    db?.removeItem?.("goose:telemetry:v1");
  } catch { /* ignore */ }
}

function trackOpen() {
  openedOnce = true;
  track("app.open");
}

export function setTelemetryModule(mod: TelemetryModule) {
  currentModule = mod;
}

export function resolveTelemetryModule(flags: {
  loadStatus: string;
  quickMode: boolean;
  showTrash: boolean;
  showDataTransfer: boolean;
  showAddForm: boolean;
  privacyOpen: boolean;
  feedbackOpen: boolean;
  hasDetail: boolean;
}): TelemetryModule {
  if (flags.loadStatus !== "ready") return "loading";
  if (flags.quickMode) return "quick";
  if (flags.showTrash) return "trash";
  if (flags.showDataTransfer) return "transfer";
  if (flags.showAddForm) return "add";
  if (flags.privacyOpen) return "privacy";
  if (flags.feedbackOpen) return "feedback";
  return flags.hasDetail ? "detail" : "main";
}

export function initAppTelemetry(theme: () => string) {
  if (initialized) return;
  initialized = true;

  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  if (typeof window !== "undefined") {
    window.addEventListener("goose-2fa:plugin-enter", () => {
      if (fallbackTimer !== undefined) {
        clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      trackOpen();
    });
  }

  cleanupLegacyTelemetryStorage();
  const sysInfo = typeof window !== "undefined" ? window.goose2fa?.getSystemInfo?.() : undefined;
  initTelemetry({
    project: "2fa",
    version,
    theme,
    ...(sysInfo?.osVersion ? { osVersion: () => sysInfo.osVersion } : {}),
    ...(sysInfo?.arch ? { arch: () => sysInfo.arch } : {}),
    module: () => currentModule,
  });

  if (typeof window !== "undefined") {
    if (!window.goose2fa) {
      trackOpen();
    } else {
      fallbackTimer = setTimeout(() => {
        fallbackTimer = undefined;
        if (!openedOnce) trackOpen();
      }, 1000);
    }
  }
}

/** No-op kept temporarily for QuickCode.tsx while edited concurrently. */
export function trackCodeCopy() {}

export {
  getTelemetryConsent,
  isTelemetryEnabled,
  needsTelemetryConsent,
  setTelemetryEnabled,
  subscribeTelemetry,
  TELEMETRY_DISCLOSURE,
  telemetryPreview,
  trackError,
};
