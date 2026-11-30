import { Button } from "@ep133/ui/button";
import { Checkbox } from "@ep133/ui/checkbox";
import { useEffect, useState } from "react";
import { useDeviceStore } from "@/stores/device-store";
import { useI18n } from "@/stores/i18n-store";

function formatClockTime(epochSeconds: number): string {
  const ms = epochSeconds > 1e11 ? epochSeconds : epochSeconds * 1000;
  const date = new Date(ms);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const millis = String(date.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${millis}`;
}

export function MidiMonitorPanel() {
  const { messages } = useI18n();
  const midiLog = useDeviceStore((s) => s.midiLog);
  const midiPaused = useDeviceStore((s) => s.midiPaused);
  const midiShowNoteOff = useDeviceStore((s) => s.midiShowNoteOff);
  const midiTotalHits = useDeviceStore((s) => s.midiTotalHits);
  const subscribeMidi = useDeviceStore((s) => s.subscribeMidi);
  const setMidiPaused = useDeviceStore((s) => s.setMidiPaused);
  const setMidiShowNoteOff = useDeviceStore((s) => s.setMidiShowNoteOff);
  const clearMidiLog = useDeviceStore((s) => s.clearMidiLog);
  const [dirFilter, setDirFilter] = useState<"all" | "in" | "out">("all");

  useEffect(() => {
    return subscribeMidi();
  }, [subscribeMidi]);

  const filteredLog = dirFilter === "all" ? midiLog : midiLog.filter((e) => e.direction === dirFilter);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={midiPaused ? "primary" : "outline"}
            onClick={() => setMidiPaused(!midiPaused)}
          >
            {midiPaused ? messages.device.resume : messages.device.pause}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={clearMidiLog}>
            {messages.device.clear}
          </Button>
          <div className="ml-1 inline-flex items-center gap-0.5">
            {(["all", "in", "out"] as const).map((dir) => (
              <Button
                key={dir}
                type="button"
                size="xs"
                variant={dirFilter === dir ? "dark" : "subtle"}
                onClick={() => setDirFilter(dir)}
              >
                {dir.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="midi-note-off-checkbox"
            className="inline-flex items-center gap-1.5 font-mono text-[10px] text-te-ink-2 cursor-pointer"
          >
            <Checkbox
              id="midi-note-off-checkbox"
              checked={midiShowNoteOff}
              onCheckedChange={(checked) => setMidiShowNoteOff(Boolean(checked))}
            />
            {messages.device.noteOff}
          </label>
          <span className="font-num rounded-xs border border-line bg-te-plate px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-te-ink">
            {midiTotalHits} {messages.device.hits}
          </span>
        </div>
      </div>

      <div className="max-h-62 overflow-y-auto thin-scroll rounded-sm border border-te-ink bg-te-screen p-2.5 font-mono text-[11px] text-te-screen-text">
        {filteredLog.length === 0 ? (
          <p className="py-8 text-center text-[11px] text-te-screen-text/50">{messages.device.midiWaiting}</p>
        ) : (
          <ul className="space-y-1">
            {filteredLog.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 border-b border-te-white/10 pb-0.5 last:border-b-0"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="font-num shrink-0 text-[10px] tabular-nums text-te-screen-text/50">
                    {formatClockTime(entry.time)}
                  </span>
                  <span
                    className={`shrink-0 rounded-xs px-1 text-[9px] font-bold uppercase ${
                      entry.direction === "out"
                        ? "bg-te-orange/25 text-te-screen-orange"
                        : "bg-te-blue/25 text-te-screen-blue"
                    }`}
                  >
                    {entry.direction}
                  </span>
                  <span className="font-num shrink-0 font-bold text-te-screen-text">
                    {entry.pad ?? "—"}
                  </span>
                  <span className="truncate text-[10px] text-te-screen-text/75">
                    {entry.noteLabel} ({entry.note})
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 font-num text-[10px] tabular-nums">
                  <span className="text-te-screen-text/55">ch{entry.channel}</span>
                  <span className={entry.on ? "text-te-screen-orange" : "text-te-screen-text/40"}>
                    {entry.on ? `v${entry.velocity}` : "off"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
