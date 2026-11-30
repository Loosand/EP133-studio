import { Button, PlainButton } from "@ep133/ui/button";
import { useState } from "react";
import type { KitItem } from "@/api/types";
import { useConfirmAction } from "@/components/sounds/use-confirm-action";
import { useDesignerStore } from "@/stores/designer-store";
import { useI18n } from "@/stores/i18n-store";

export function KitTab() {
  const { messages } = useI18n();
  const schema = useDesignerStore((s) => s.schema);
  const kitStyle = useDesignerStore((s) => s.kitStyle);
  const kitItems = useDesignerStore((s) => s.kitItems);
  const kitLoading = useDesignerStore((s) => s.kitLoading);
  const kitProgress = useDesignerStore((s) => s.kitProgress);

  const chooseKitStyle = useDesignerStore((s) => s.chooseKitStyle);
  const auditionKitItem = useDesignerStore((s) => s.auditionKitItem);
  const openDesign = useDesignerStore((s) => s.openDesign);
  const uploadKit = useDesignerStore((s) => s.uploadKit);

  const [hitPad, setHitPad] = useState<string | null>(null);
  const { isConfirming, confirmOrRun } = useConfirmAction();

  const styles = schema?.kit_styles ?? [];

  const handleAudition = (item: KitItem) => {
    setHitPad(item.pad);
    window.setTimeout(() => {
      setHitPad((curr) => (curr === item.pad ? null : curr));
    }, 160);
    void auditionKitItem(item);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
            {messages.sounds.kitStyle}
          </span>
          {styles.map((style) => {
            const active = kitStyle === style;
            return (
              <PlainButton
                key={style}
                type="button"
                onClick={() => {
                  void chooseKitStyle(style);
                }}
                className={`rounded-[4px] border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase cursor-pointer transition-colors ${
                  active
                    ? "border-te-orange bg-te-orange text-white"
                    : "border-te-ink/20 bg-paper text-te-ink hover:border-te-ink/45"
                }`}
              >
                {style}
              </PlainButton>
            );
          })}
        </div>

        <Button
          type="button"
          size="sm"
          variant={isConfirming("kit-upload") ? "primary" : "dark"}
          disabled={kitItems.length === 0}
          onClick={() => confirmOrRun("kit-upload", () => uploadKit())}
        >
          {isConfirming("kit-upload")
            ? `Upload ${kitStyle ?? ""} kit (12 slots)?`
            : messages.sounds.uploadKit}
        </Button>
      </div>

      {kitProgress.visible && (
        <div className="space-y-1 rounded-[5px] border border-te-ink/18 bg-paper-2/80 p-2">
          <div className="h-2 w-full overflow-hidden rounded-[2px] bg-paper-3">
            <div
              className="h-full bg-te-orange transition-all duration-150"
              style={{ width: `${kitProgress.pct}%` }}
            />
          </div>
          <p className={`font-mono text-[11px] ${kitProgress.error ? "text-te-red" : "text-te-ink-2"}`}>
            {kitProgress.text}
          </p>
        </div>
      )}

      {kitLoading ? (
        <p className="py-6 text-center font-mono text-xs text-te-muted">{messages.sounds.generatingKit}</p>
      ) : kitItems.length === 0 ? (
        <p className="py-6 text-center font-mono text-xs text-te-muted">{messages.sounds.chooseKitHint}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {kitItems.map((item) => {
            const flashed = hitPad === item.pad;
            return (
              <div
                key={item.pad}
                className={`flex flex-col justify-between rounded-[5px] border p-2 transition-colors ${
                  flashed
                    ? "border-te-orange bg-te-orange-soft/65"
                    : "border-te-ink/18 bg-paper hover:border-te-ink/35 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-num rounded-[2px] bg-te-ink px-1.5 py-0.5 text-[11px] font-bold text-paper">
                    {item.pad}
                  </span>
                  <PlainButton
                    type="button"
                    onClick={() => void openDesign(item.design, { saved: null, switchTab: true })}
                    className="font-mono text-[10px] uppercase text-te-muted hover:text-te-orange cursor-pointer"
                  >
                    {messages.sounds.editKitPad}
                  </PlainButton>
                </div>
                <PlainButton
                  type="button"
                  onClick={() => handleAudition(item)}
                  onDoubleClick={() => void openDesign(item.design, { saved: null, switchTab: true })}
                  title="Click to audition · Double-click to open in Designer"
                  className="mt-1.5 text-left cursor-pointer"
                >
                  <div className="truncate font-semibold text-te-ink">{item.design.name}</div>
                  <div className="font-mono text-[10px] uppercase text-te-muted">{item.role}</div>
                </PlainButton>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
