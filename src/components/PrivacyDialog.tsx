import { useEffect, useState } from "react";
import { Switch } from "@base-ui/react/switch";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  isTelemetryEnabled,
  PRIVACY_POLICY_URL,
  setTelemetryEnabled,
  subscribeTelemetry,
  TELEMETRY_DISCLOSURE,
  telemetryPreview,
} from "@/lib/analytics";

function openExternal(url: string) {
  const u = (window as { utools?: { shellOpenExternal?: (u: string) => void } }).utools;
  if (typeof u?.shellOpenExternal === "function") {
    u.shellOpenExternal(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function PrivacyDialog({ onClose }: { onClose: () => void }) {
  const [enabled, setEnabled] = useState(() => isTelemetryEnabled());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [preview, setPreview] = useState(() => telemetryPreview());

  useEffect(() => {
    const sync = () => {
      setEnabled(isTelemetryEnabled());
      setPreview(telemetryPreview());
    };
    sync();
    return subscribeTelemetry(sync);
  }, []);

  const handleToggle = (checked: boolean) => {
    setTelemetryEnabled(checked);
    setEnabled(isTelemetryEnabled());
    setPreview(telemetryPreview());
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="flex max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0">
        <div className="flex shrink-0 items-center justify-between px-4 pt-4 pb-3">
          <DialogTitle className="text-[15px]">隐私与统计</DialogTitle>
          <DialogClose
            className="icon-control rounded-md p-1 text-fg-muted"
            aria-label="关闭"
          >
            <X size={15} />
          </DialogClose>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 pb-3">
          <div className="flex items-center justify-between gap-3 rounded-cell border bg-surface px-3.5 py-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="telemetry-switch" className="block text-[13px] font-medium text-fg">
                发送匿名使用统计
              </label>
              <p className="mt-0.5 text-[11.5px] leading-snug text-fg-muted">
                {TELEMETRY_DISCLOSURE.summary}
              </p>
            </div>
            <Switch.Root
              id="telemetry-switch"
              checked={enabled}
              onCheckedChange={handleToggle}
              className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-border transition-colors data-checked:bg-accent"
            >
              <Switch.Thumb className="pointer-events-none block size-4 translate-x-0.5 rounded-full bg-surface shadow-xs transition-transform data-checked:translate-x-[18px] data-checked:bg-accent-fg" />
            </Switch.Root>
          </div>

          <details className="group rounded-cell border bg-surface px-3.5 py-2.5 text-[11.5px] leading-relaxed text-fg-muted">
            <summary className="cursor-pointer select-none text-[12px] font-medium text-fg">
              发送到 {TELEMETRY_DISCLOSURE.host} 的内容
            </summary>
            <div className="mt-2 space-y-1.5">
              <ul className="list-disc space-y-0.5 pl-4">
                {TELEMETRY_DISCLOSURE.fields.map((field) => (
                  <li key={field}>{field}</li>
                ))}
              </ul>
              <p>{TELEMETRY_DISCLOSURE.never}</p>
              <p>意见反馈同样连接 {TELEMETRY_DISCLOSURE.host}；更新通知取自 raw.githubusercontent.com 与 jsdelivr.net。</p>
            </div>
          </details>

          {previewOpen ? (
            <pre
              aria-label="上报内容"
              className="max-h-56 overflow-auto rounded-lg border bg-surface p-3 font-mono text-[11px] leading-relaxed text-fg-muted select-text"
            >
              {JSON.stringify(preview, null, 2)}
            </pre>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3">
          <button
            type="button"
            className="text-[12px] text-fg-muted underline underline-offset-2 hover:text-fg"
            onClick={() => openExternal(PRIVACY_POLICY_URL)}
          >
            隐私政策
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={previewOpen}
            onClick={() => {
              setPreview(telemetryPreview());
              setPreviewOpen((open) => !open);
            }}
          >
            {previewOpen ? "收起上报内容" : "查看上报内容"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
