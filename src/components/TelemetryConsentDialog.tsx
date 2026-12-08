import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  PRIVACY_POLICY_URL,
  setTelemetryEnabled,
  TELEMETRY_DISCLOSURE,
} from "@/lib/analytics";

function openExternal(url: string) {
  const u = (window as { utools?: { shellOpenExternal?: (u: string) => void } }).utools;
  if (typeof u?.shellOpenExternal === "function") {
    u.shellOpenExternal(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function TelemetryConsentDialog({ onDone }: { onDone: () => void }) {
  const acceptRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    acceptRef.current?.focus();
  }, []);

  const choose = (enabled: boolean) => {
    setTelemetryEnabled(enabled);
    onDone();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) choose(false); }}>
      <DialogContent className="flex max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 px-4 pt-4 pb-2">
          <DialogTitle className="text-[15px]">帮我们改进鹅的二次验证</DialogTitle>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 py-1">
          <p className="text-[13px] leading-relaxed text-fg">
            {TELEMETRY_DISCLOSURE.summary}
          </p>
          <p className="text-[12px] leading-relaxed text-fg-muted">
            会发送到 {TELEMETRY_DISCLOSURE.host}，可在 设置 → 隐私与统计 随时关闭。{" "}
            <button
              type="button"
              className="text-fg-muted underline underline-offset-2 hover:text-fg"
              onClick={() => openExternal(PRIVACY_POLICY_URL)}
            >
              了解详情
            </button>
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 px-4 pt-3 pb-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => choose(false)}
          >
            不用了
          </Button>
          <Button
            ref={acceptRef}
            type="button"
            size="sm"
            autoFocus
            onClick={() => choose(true)}
          >
            好的
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
