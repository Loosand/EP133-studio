import { Button } from "@ep133/ui/button";
import { StatusPill } from "@ep133/ui/status-pill";
import { useI18n } from "@/stores/i18n-store";
import { FIRST_EMPTY_PROJECT, usePadsStore } from "@/stores/pads-store";
import { useStudioStore } from "@/stores/studio-store";

export function LearnHardwareStatusBar() {
  const { messages } = useI18n();
  const ml = messages.learn;

  const connection = useStudioStore((s) => s.server?.connection);
  const hardware = Boolean(connection?.connected && !connection.simulated);
  const project = usePadsStore((s) => s.project);
  const group = usePadsStore((s) => s.group);
  const pads = usePadsStore((s) => s.pads);
  const loading = usePadsStore((s) => s.loading);
  const openProject = usePadsStore((s) => s.openProject);

  const loadedCount = Object.values(pads).filter((p) => p.sound !== null).length;
  const projectLabel = project !== null ? `${ml.projectPrefix}${String(project).padStart(2, "0")}` : null;
  const showEmptyProjectShortcut = hardware && (project === null || project < FIRST_EMPTY_PROJECT);

  return (
    <div
      data-slot="learn-hardware-status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-te-line-soft pb-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusPill
          tone={hardware ? "hardware" : "neutral"}
          label={
            hardware
              ? `${ml.usbConnected}${connection?.port ? ` · ${connection.port}` : ""}`
              : ml.usbSimulator
          }
        />
        {hardware && projectLabel ? <StatusPill tone="neutral" label={projectLabel} /> : null}
        <StatusPill tone="neutral" label={`${ml.groupPrefix} ${group}`} />
        {hardware && loadedCount > 0 ? (
          <span className="font-mono text-xs text-te-muted">
            <span className="font-num font-semibold text-te-ink">{loadedCount}</span> {ml.padsLoaded}
          </span>
        ) : null}
      </div>

      {showEmptyProjectShortcut ? (
        <Button
          size="xs"
          variant="tactile"
          disabled={loading}
          onClick={() => void openProject(FIRST_EMPTY_PROJECT)}
        >
          {ml.switchToEmptyProject}
        </Button>
      ) : null}
    </div>
  );
}
