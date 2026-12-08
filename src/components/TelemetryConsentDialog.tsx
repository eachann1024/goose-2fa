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
  const declineRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    declineRef.current?.focus();
  }, []);

  const choose = (enabled: boolean) => {
    setTelemetryEnabled(enabled);
    onDone();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) choose(false); }}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-3 overflow-y-auto p-4">
        <DialogTitle className="text-[15px]">匿名使用统计说明</DialogTitle>

        <p className="text-[12.5px] leading-relaxed text-fg-muted">
          账户密钥与验证码默认仅保存在本机。为了改进体验，你可以选择是否开启匿名使用统计（默认关闭，经你同意后才会发送数据）。
        </p>

        <div className="space-y-2 rounded-cell border bg-surface px-3.5 py-3 text-[12px] leading-relaxed text-fg-muted">
          <p><span className="font-medium text-fg">上报域名：</span>{TELEMETRY_DISCLOSURE.host}</p>
          <p><span className="font-medium text-fg">用途：</span>{TELEMETRY_DISCLOSURE.purpose}</p>
          <div>
            <p className="font-medium text-fg">上报字段：</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {TELEMETRY_DISCLOSURE.fields.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
          </div>
          <p><span className="font-medium text-fg">绝不发送：</span>{TELEMETRY_DISCLOSURE.never}</p>
          <p><span className="font-medium text-fg">随时关闭：</span>{TELEMETRY_DISCLOSURE.where}</p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            className="text-[12px] text-fg-muted underline underline-offset-2 hover:text-fg"
            onClick={() => openExternal(PRIVACY_POLICY_URL)}
          >
            查看隐私政策
          </button>
          <div className="flex items-center gap-2">
            <Button
              ref={declineRef}
              type="button"
              variant="outline"
              size="sm"
              autoFocus
              onClick={() => choose(false)}
            >
              不开启
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => choose(true)}
            >
              同意并开启
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
