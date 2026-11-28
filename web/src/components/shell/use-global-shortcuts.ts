import { useEffect } from "react";
import { useEditorStore } from "@/stores/editor-store";
import { useGuideStore } from "@/stores/guide-store";
import { useLayoutStore } from "@/stores/layout-store";
import { useStudioStore } from "@/stores/studio-store";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function useGlobalShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          useEditorStore.getState().redo();
        } else {
          useEditorStore.getState().undo();
        }
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.code === "Space") {
        // Let native buttons/tabs handle Space when explicitly focused inside controls unless user pressed elsewhere.
        if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement) {
          return;
        }
        event.preventDefault();
        const store = useStudioStore.getState();
        if (store.pass) {
          void store.stopPlayback();
        } else {
          void store.playWhat(store.view === "song" ? "song" : "pattern");
        }
        return;
      }

      if (event.key === "l" || event.key === "L") {
        event.preventDefault();
        useStudioStore.getState().toggleLog();
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        const guide = useGuideStore.getState();
        guide.setOpen(!guide.open);
        return;
      }

      if (event.key === "Escape") {
        const guide = useGuideStore.getState();
        if (guide.open) {
          guide.setOpen(false);
          return;
        }
        const layout = useLayoutStore.getState();
        if (layout.editing) {
          layout.setEditing(false);
          return;
        }
        const studio = useStudioStore.getState();
        if (studio.logOpen) {
          studio.setLogOpen(false);
          return;
        }
        if (studio.focus) {
          studio.setFocus(false);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
