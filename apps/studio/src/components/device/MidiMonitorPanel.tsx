import { Button } from "@ep133/ui/button";
import { Checkbox } from "@ep133/ui/checkbox";
import { useEffect } from "react";
import { TermTip } from "@/components/ui/term-tip";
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

  useEffect(() => {
    return subscribeMidi();
  }, [subscribeMidi]);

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
          <TermTip id="midiMonitor" />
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
          <span className="font-num rounded-[2px] bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink">
            {midiTotalHits} {messages.device.hits}
          </span>
        </div>
      </div>

      <div className="max-h-[248px] overflow-y-auto thin-scroll rounded-[6px] border border-te-ink/30 bg-[#070708] p-2.5 font-mono text-[11px] text-[#ebe8de] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        {midiLog.length === 0 ? (
          <p className="py-8 text-center text-[11px] text-[#ebe8de]/50">{messages.device.midiWaiting}</p>
        ) : (
          <ul className="space-y-1">
            {midiLog.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 border-b border-white/10 pb-0.5 last:border-b-0"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="font-num shrink-0 text-[10px] text-[#ebe8de]/50">
                    {formatClockTime(entry.time)}
                  </span>
                  <span
                    className={`shrink-0 rounded-[2px] px-1 text-[9px] font-bold uppercase ${
                      entry.direction === "out"
                        ? "bg-[#f15a22]/25 text-[#f15a22]"
                        : "bg-[#5394b5]/25 text-[#5394b5]"
                    }`}
                  >
                    {entry.direction}
                  </span>
                  <span className="font-num shrink-0 font-bold text-[#ebe8de]">{entry.pad ?? "—"}</span>
                  <span className="truncate text-[10px] text-[#ebe8de]/75">
                    {entry.noteLabel} ({entry.note})
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 font-num text-[10px]">
                  <span className="text-[#ebe8de]/55">ch{entry.channel}</span>
                  <span className={entry.on ? "text-[#f15a22]" : "text-[#ebe8de]/40"}>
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
