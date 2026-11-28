"use client";

import { GripHorizontalIcon, XIcon } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useRef } from "react";
import { HeroEp133Unit, type HeroEp133UnitProps } from "@/components/HeroEp133Unit";
import { Button } from "@ep133/ui/button";

const MemoHeroEp133Unit = memo(HeroEp133Unit);

export interface FloatingHardwareWindowProps extends HeroEp133UnitProps {
  open: boolean;
  onClose: () => void;
  initialPos?: { x: number; y: number } | null;
  onPosChange?: (pos: { x: number; y: number }) => void;
}

function clampPos(x: number, y: number, w: number, h: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  const maxX = Math.max(12, window.innerWidth - Math.min(w, window.innerWidth - 24));
  const maxY = Math.max(54, window.innerHeight - Math.min(120, h));
  return {
    x: Math.round(Math.max(12, Math.min(maxX, x))),
    y: Math.round(Math.max(54, Math.min(maxY, y))),
  };
}

export function FloatingHardwareWindow({
  open,
  onClose,
  initialPos = null,
  onPosChange,
  ...unitProps
}: FloatingHardwareWindowProps) {
  const winRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<{ x: number; y: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const applyTransform = (x: number, y: number) => {
    if (winRef.current) {
      winRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    const w = winRef.current?.offsetWidth || 468;
    const h = winRef.current?.offsetHeight || 560;
    const seed = initialPos ?? posRef.current ?? { x: window.innerWidth - w - 20, y: 64 };
    const clamped = clampPos(seed.x, seed.y, w, h);
    posRef.current = clamped;
    applyTransform(clamped.x, clamped.y);
  }, [open, initialPos]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      if (!posRef.current || !winRef.current) return;
      const clamped = clampPos(
        posRef.current.x,
        posRef.current.y,
        winRef.current.offsetWidth || 468,
        winRef.current.offsetHeight || 560,
      );
      posRef.current = clamped;
      applyTransform(clamped.x, clamped.y);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [open]);

  if (!open) return null;

  const startDrag = (ev: React.PointerEvent<HTMLDivElement>) => {
    if ((ev.target as HTMLElement).closest("button")) return;
    ev.preventDefault();

    const handle = ev.currentTarget;
    handle.setPointerCapture(ev.pointerId);

    const winEl = winRef.current;
    const w = winEl?.offsetWidth || 468;
    const h = winEl?.offsetHeight || 560;
    const origin = posRef.current ?? clampPos(window.innerWidth - w - 20, 64, w, h);
    const startX = ev.clientX;
    const startY = ev.clientY;
    draggingRef.current = true;

    if (bodyRef.current) {
      bodyRef.current.style.pointerEvents = "none";
    }

    const onMove = (me: PointerEvent) => {
      if (!draggingRef.current) return;
      const next = clampPos(origin.x + (me.clientX - startX), origin.y + (me.clientY - startY), w, h);
      posRef.current = next;
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          if (posRef.current) applyTransform(posRef.current.x, posRef.current.y);
        });
      }
    };

    const finishDrag = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (posRef.current) {
        applyTransform(posRef.current.x, posRef.current.y);
        onPosChange?.(posRef.current);
      }
      if (bodyRef.current) {
        bodyRef.current.style.pointerEvents = "";
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
  };

  return (
    <div
      ref={winRef}
      role="dialog"
      aria-label="EP-133 K.O. II Hardware Instrument"
      style={{
        left: 0,
        top: 0,
        willChange: "transform",
        contain: "layout style",
      }}
      className="fixed z-40 w-[min(468px,calc(100vw-24px))] overflow-hidden rounded-[10px] border border-te-ink/30 bg-[#e6e4dd] shadow-[0_18px_42px_-14px_rgba(24,22,20,0.38),0_4px_12px_rgba(24,22,20,0.14)]"
    >
      {/* Draggable DAW Instrument Window Header */}
      <div
        onPointerDown={startDrag}
        className="flex items-center justify-between gap-2 bg-[#22201f] px-3 py-2 text-paper cursor-grab active:cursor-grabbing select-none touch-none"
      >
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
          <span className="inline-block size-2 rounded-full bg-te-orange" />
          <span>EP-133 K.O. II</span>
          <GripHorizontalIcon className="size-3.5 text-white/40" />
          <span className="hidden sm:inline font-normal text-[10px] text-white/50">
            {unitProps.locale === "zh-CN" ? "按住拖拽移动" : "Drag"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <kbd className="rounded-[3px] border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px] text-white/75">
            K
          </kbd>
          <Button
            type="button"
            variant="ghost-dark"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close hardware window"
            title={unitProps.locale === "zh-CN" ? "关闭（记住偏好，可随时按 K 重开）" : "Close (saved; press K anytime)"}
            className="size-6 rounded-[4px]"
          >
            <XIcon className="size-3.5" />
          </Button>
        </div>
      </div>

      <div ref={bodyRef} className="thin-scroll max-h-[calc(100dvh-112px)] overflow-y-auto p-3.5">
        <MemoHeroEp133Unit {...unitProps} hidePresetPills />
      </div>
    </div>
  );
}
