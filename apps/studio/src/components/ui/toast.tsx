import {
  createToaster,
  ToastClose,
  ToastDescription,
  Toast as ToastPrimitive,
  ToastRegion,
  ToastTitle,
} from "@ui-sdk/react/toast";
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, XCircleIcon, XIcon } from "lucide-react";
import { MESSAGES_BY_LOCALE, type Messages } from "@/i18n";
import type { NotificationKey } from "@/i18n/locales/notifications";
import { useI18n, useI18nStore } from "@/stores/i18n-store";

type NotificationText = NotificationKey | ((messages: Messages) => string);
type NotificationValues = Record<string, string | number>;
const queue = createToaster<string>();

function formatTitle(messages: Messages, text: NotificationText, values?: NotificationValues) {
  if (typeof text === "function") return text(messages);
  return messages.notifications[text].replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    values?.[key] !== undefined ? String(values[key]) : placeholder,
  );
}

function errorDetailKey(reason: string, text: NotificationText): NotificationKey | undefined {
  const normalized = reason.toLowerCase();
  if (
    /(?:not connected to (?:a midi device|the ep-133)|connect the ep-133 first|^not connected[.!]?$)/.test(
      normalized,
    )
  ) {
    return text === "playbackFailed" ? "midiPlaybackDisconnected" : "midiDisconnected";
  }
  if (/no midi outputs found|no midi output matching|no ep-133 midi port pair found/.test(normalized)) {
    return "midiPortMissing";
  }
  if (/disconnected while opening|midi session ended|could not send midi/.test(normalized)) {
    return "midiPortLost";
  }
  if (normalized.includes("another studio tab is using")) return "midiLocked";
  if (normalized.includes("midi sysex permission is required")) return "midiPermission";
  if (normalized.includes("to connect over web midi")) return "midiBrowser";
  if (normalized.includes("connect one ep-133 at a time")) return "midiMultiple";
  if (/midi session to finish closing|device operation is already running/.test(normalized)) {
    return "midiBusy";
  }
  if (
    /^failed to fetch$|^load failed$|^networkerror when attempting to fetch resource\.?$/.test(normalized)
  ) {
    return "networkUnavailable";
  }
}

interface LocalizedToast {
  title: (messages: Messages) => string;
  detailKey?: NotificationKey;
  diagnostics?: string;
}

function showToast(
  type: "success" | "info" | "error",
  text: NotificationText,
  values?: NotificationValues,
  reason?: unknown,
) {
  const raw = (reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "").trim();
  const detailKey = raw ? errorDetailKey(raw, text) : undefined;
  const content: LocalizedToast = {
    title: (messages) => formatTitle(messages, text, values),
    detailKey,
    diagnostics: raw && !detailKey ? raw : undefined,
  };
  const messages = MESSAGES_BY_LOCALE[useI18nStore.getState().locale];
  queue({
    type,
    title: content.title(messages),
    description: detailKey ? messages.notifications[detailKey] : undefined,
    data: content,
  });
}

export const studioToaster = {
  success: (text: NotificationText, values?: NotificationValues) => showToast("success", text, values),
  info: (text: NotificationText, values?: NotificationValues) => showToast("info", text, values),
  error: (text: NotificationText, reason?: unknown) => showToast("error", text, undefined, reason),
};

export function StudioToastRegion() {
  const { messages } = useI18n();
  const copy = messages.notifications;
  return (
    <ToastRegion
      toaster={queue}
      side="bottom"
      align="end"
      aria-label={copy.region}
      pendingAnnouncement={copy.loading}
      className="fixed right-4 bottom-4 z-50 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2 outline-none"
    >
      {(toast) => {
        // The queue is private and all writers attach localized content in showToast.
        const content = toast.data as LocalizedToast;
        return (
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
              <ToastTitle className="block text-xs font-semibold text-te-ink">
                {content.title(messages)}
              </ToastTitle>
              {content.detailKey ? (
                <ToastDescription className="mt-0.5 block text-[11px] text-te-ink-2">
                  {copy[content.detailKey]}
                </ToastDescription>
              ) : null}
              {content.diagnostics ? (
                <details className="mt-1 text-[11px] text-te-ink-2">
                  <summary className="cursor-pointer">{copy.details}</summary>
                  <p className="mt-0.5 max-h-24 overflow-auto whitespace-pre-wrap break-words">
                    {content.diagnostics}
                  </p>
                </details>
              ) : null}
            </div>
            <ToastClose
              aria-label={copy.dismiss}
              className="shrink-0 rounded-[2px] p-0.5 text-te-muted hover:bg-paper-2 hover:text-te-ink"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </ToastClose>
          </ToastPrimitive>
        );
      }}
    </ToastRegion>
  );
}
