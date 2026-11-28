"use client";

import { GripHorizontalIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HeroEp133Unit, type HeroEp133UnitProps } from "@/components/HeroEp133Unit";

export interface FloatingHardwareWindowProps extends HeroEp133UnitProps {
  open: boolean;
  onClose: () => void;
}

export function FloatingHardwareWindow({ open, onClose, ...unitProps }: FloatingHardwareWindowProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const winRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    if (pos === null && typeof window !== "undefined") {
      const initX = Math.max(16, window.innerWidth - 492);
      setPos({ x: initX, y: 66 });
    }
  }, [open, pos]);

  if (!open) return null;

  const startDrag = (ev: React.PointerEvent<HTMLDivElement>) => {
    if ((ev.target as HTMLElement).closest("button")) return;
    ev.preventDefault();
    const startX = ev.clientX;
    const startY = ev.clientY;
    const rect = winRef.current?.getBoundingClientRect();
    const originX = pos?.x ?? rect?.left ?? 24;
    const originY = pos?.y ?? rect?.top ?? 66;
    const w = rect?.width ?? 468;
    const h = rect?.height ?? 520;

    const onMove = (me: PointerEvent) => {
      const maxX = Math.max(12, window.innerWidth - Math.min(w, window.innerWidth - 24));
      const maxY = Math.max(56, window.innerHeight - Math.min(120, h));
      const nx = Math.max(12, Math.min(maxX, originX + (me.clientX - startX)));
      const ny = Math.max(54, Math.min(maxY, originY + (me.clientY - startY)));
      setPos({ x: nx, y: ny });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  return (
    <div
      ref={winRef}
      role="dialog"
      aria-label="EP-133 K.O. II Hardware Instrument"
      style={pos ? { left: `${pos.x}px`, top: `${pos.y}px` } : { right: "20px", top: "66px" }}
      className="fixed z-40 w-[min(468px,calc(100vw-24px))] overflow-hidden rounded-[10px] border border-te-ink/30 bg-[#e6e4dd] shadow-[0_24px_60px_-14px_rgba(24,22,20,0.45),0_4px_14px_rgba(24,22,20,0.18)]"
    >
      {/* Draggable DAW Instrument Window Header */}
      <div
        onPointerDown={startDrag}
        className="flex items-center justify-between gap-2 bg-[#22201f] px-3 py-2 text-paper cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
          <span className="inline-block size-2 rounded-full bg-te-orange" />
          <span>EP-133 K.O. II · Hardware</span>
          <GripHorizontalIcon className="size-3.5 text-white/40" />
        </div>

        <div className="flex items-center gap-1.5">
          <kbd className="rounded-[3px] border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px] text-white/75">
            K
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hardware window"
            className="rounded-[4px] p-1 text-white/70 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="thin-scroll max-h-[calc(100dvh-112px)] overflow-y-auto p-3.5">
        <HeroEp133Unit {...unitProps} hidePresetPills />
      </div>
    </div>
  );
}
