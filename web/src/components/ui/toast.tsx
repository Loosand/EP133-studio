import {
  createToaster,
  ToastAction,
  ToastClose,
  ToastDescription,
  Toast as ToastPrimitive,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, XCircleIcon, XIcon } from "lucide-react";

export const studioToaster = createToaster();

export function StudioToastRegion() {
  return (
    <ToastRegion
      toaster={studioToaster}
      side="bottom"
      align="end"
      aria-label="Notifications"
      className="fixed right-4 bottom-4 z-50 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2 outline-none"
    >
      {() => (
        <ToastPrimitive
          data-slot="toast"
          className="flex items-start gap-2.5 rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 text-te-ink shadow-te data-[type=error]:border-te-red data-[type=error]:bg-[#fff5f4] data-[type=warning]:border-warn data-[type=success]:border-good"
        >
          <span className="mt-0.5 shrink-0" aria-hidden="true">
            <CheckCircle2Icon className="hidden size-4 text-good in-data-[type=success]:block" />
            <InfoIcon className="hidden size-4 text-te-ink-2 in-data-[type=info]:block" />
            <AlertTriangleIcon className="hidden size-4 text-warn in-data-[type=warning]:block" />
            <XCircleIcon className="hidden size-4 text-te-red in-data-[type=error]:block" />
          </span>
          <div className="min-w-0 flex-1">
            <ToastTitle className="block text-xs font-semibold text-te-ink" />
            <ToastDescription className="mt-0.5 block text-[11px] text-te-ink-2" />
            <ToastAction className="mt-1.5 inline-flex rounded-[2px] border border-te-ink bg-te-orange px-2 py-0.5 text-[11px] font-semibold text-te-ink" />
          </div>
          <ToastClose
            aria-label="Dismiss notification"
            className="shrink-0 rounded-[2px] p-0.5 text-te-muted hover:bg-paper-2 hover:text-te-ink"
          >
            <XIcon className="size-3.5" aria-hidden="true" />
          </ToastClose>
        </ToastPrimitive>
      )}
    </ToastRegion>
  );
}
