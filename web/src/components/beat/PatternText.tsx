import type * as React from "react";
import { Textarea } from "@/components/ui/input";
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
      value={text}
      spellCheck={false}
      aria-label="Pattern notation source"
      onChange={(ev) => setText(ev.currentTarget.value, "text")}
      className="pattern-textarea"
    />
  );
}
