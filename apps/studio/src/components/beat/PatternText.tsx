import { Textarea } from "@ep133/ui/input";
import type * as React from "react";
import { useEditorStore } from "@/stores/editor-store";

export interface PatternTextProps {
  textAreaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function PatternText({ textAreaRef }: PatternTextProps) {
  const text = useEditorStore((s) => s.text);
  const setText = useEditorStore((s) => s.setText);

  return (
    <Textarea
      id="pattern-text"
      ref={textAreaRef}
      variant="notation"
      value={text}
      spellCheck={false}
      aria-label="Pattern notation source"
      onChange={(ev) => setText(ev.currentTarget.value, "text")}
      className="min-h-[280px] rounded-[3px] border-[1.5px] border-te-ink focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:outline-offset-1"
    />
  );
}
