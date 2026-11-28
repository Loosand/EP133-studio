import { Button } from "@ep133/ui/button";
import { useEffect } from "react";
import { useConfirmAction } from "@/components/sounds/use-confirm-action";
import { useI18n } from "@/stores/i18n-store";
import { findProjectOccupant, pickDefaultProject, usePacksStore } from "@/stores/packs-store";
import { FIRST_EMPTY_PROJECT, PROJECT_COUNT } from "@/stores/pads-store";
import { useStudioStore } from "@/stores/studio-store";

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

export function PackListPanel() {
  const { messages } = useI18n();
  const isSoundsView = useStudioStore((s) => s.view === "sounds");

  const packs = usePacksStore((s) => s.packs);
  const status = usePacksStore((s) => s.status);
  const loading = usePacksStore((s) => s.loading);
  const busy = usePacksStore((s) => s.busy);
  const loaded = usePacksStore((s) => s.loaded);
  const error = usePacksStore((s) => s.error);
  const selectedProjects = usePacksStore((s) => s.selectedProjects);

  const subscribeEvents = usePacksStore((s) => s.subscribeEvents);
  const refresh = usePacksStore((s) => s.refresh);
  const setPackProject = usePacksStore((s) => s.setPackProject);
  const installPack = usePacksStore((s) => s.installPack);
  const removePack = usePacksStore((s) => s.removePack);

  const { isConfirming, confirmOrRun } = useConfirmAction();

  useEffect(() => {
    return subscribeEvents();
  }, [subscribeEvents]);

  useEffect(() => {
    if (isSoundsView && !loaded && !loading) {
      void refresh();
    }
  }, [isSoundsView, loaded, loading, refresh]);

  const progressPct =
    status?.total && status.total > 0
      ? Math.round(((status.done ?? 0) / status.total) * 100)
      : status?.stage === "done"
        ? 100
        : 0;
  const showProgress = Boolean(
    status && (status.running || status.stage === "done" || status.stage === "failed"),
  );

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[11px] text-te-ink-2">{messages.sounds.packIntro}</p>
        <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => void refresh()}>
          {loading ? messages.sounds.loading : messages.sounds.refresh}
        </Button>
      </div>

      {showProgress && status && (
        <div className="space-y-1 rounded-[3px] border-[1.5px] border-te-ink/35 bg-paper-2 p-2">
          <div className="h-2 w-full overflow-hidden rounded-[2px] bg-paper-3">
            <div
              className={`h-full transition-all duration-150 ${
                status.stage === "failed" ? "bg-te-red" : "bg-te-orange"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className={`font-mono text-[11px] ${status.stage === "failed" ? "text-te-red" : "text-te-ink"}`}>
            {status.pack ?? "pack"}: {status.stage ?? (status.running ? "working" : "done")}
            {status.total ? ` ${status.done ?? 0}/${status.total}` : ""}
            {status.detail ? ` · ${status.detail}` : ""}
            {status.error ? ` — ${status.error}` : ""}
          </p>
        </div>
      )}

      {error ? (
        <p className="font-mono text-xs text-te-red">Couldn&apos;t list packs: {error}</p>
      ) : packs.length === 0 ? (
        <p className="rounded-[3px] border border-dashed border-te-ink/30 bg-paper-2/60 p-4 text-center font-mono text-[11px] text-te-muted">
          {messages.sounds.noPacks}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {packs.map((pack) => {
            const targetProject = selectedProjects[pack.name] ?? pickDefaultProject(packs, pack);
            const occupant = findProjectOccupant(packs, targetProject, pack.name);
            const needsConfirmInstall =
              Boolean(occupant) || (!occupant && targetProject < FIRST_EMPTY_PROJECT);
            const installConfirmKey = `install:${pack.name}:${targetProject}`;
            const removeConfirmKey = `remove:${pack.name}`;

            return (
              <article
                key={pack.name}
                className={`flex flex-col justify-between rounded-[3px] border-[1.5px] p-3 space-y-2.5 ${
                  pack.installed ? "border-te-orange bg-paper" : "border-te-ink/40 bg-paper"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-sm text-te-ink">{pack.title}</h4>
                    <span
                      className={`shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        pack.installed ? "bg-te-orange text-te-ink" : "bg-paper-2 text-te-muted"
                      }`}
                    >
                      {pack.installed
                        ? `${messages.sounds.projectPrefix} ${pack.installed.project}`
                        : messages.sounds.notInstalled}
                    </span>
                  </div>

                  {pack.description && (
                    <p className="text-[11px] text-te-ink-2 leading-snug">{pack.description}</p>
                  )}

                  <div className="font-num font-mono text-[10px] text-te-muted">
                    {pack.samples} {messages.sounds.samplesWord} · {formatMegabytes(pack.bytes)} ·{" "}
                    {pack.patterns} {messages.sounds.patternsWord}
                    {pack.songs.length > 0
                      ? ` · ${messages.sounds.songsWord}: ${pack.songs.join(", ")}`
                      : ` · ${messages.sounds.noSongs}`}
                  </div>

                  {pack.credits.length > 0 && (
                    <details className="pt-0.5">
                      <summary className="cursor-pointer font-mono text-[10px] uppercase text-te-muted hover:text-te-ink">
                        {messages.sounds.sourcesSummary} ({pack.credits.length})
                      </summary>
                      <ul className="mt-1 space-y-0.5 pl-2 font-mono text-[10px] text-te-ink-2">
                        {pack.credits.map((credit) => (
                          <li key={`${credit.what}:${credit.source}`}>
                            <a
                              href={credit.source}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-te-orange"
                            >
                              {credit.what}
                            </a>{" "}
                            · {credit.licence}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t border-te-ink/15 pt-2">
                  <SelectField
                    aria-label={`Project to install ${pack.title} into`}
                    value={String(targetProject)}
                    onValueChange={(value) => setPackProject(pack.name, Number(value))}
                    className="h-7 min-w-0 flex-1 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-[11px] text-te-ink"
                    items={Array.from({ length: PROJECT_COUNT }, (_, index) => {
                      const project = index + 1;
                      const suffix =
                        project >= FIRST_EMPTY_PROJECT ? ` (${messages.sounds.startsEmpty})` : "";
                      return {
                        value: String(project),
                        label: `${messages.sounds.projectPrefix} ${project}${suffix}`,
                      };
                    })}
                  />

                  <Button
                    type="button"
                    size="sm"
                    variant={isConfirming(installConfirmKey) ? "dark" : "primary"}
                    disabled={busy}
                    onClick={() => {
                      if (needsConfirmInstall) {
                        confirmOrRun(installConfirmKey, () => installPack(pack.name));
                      } else {
                        void installPack(pack.name);
                      }
                    }}
                  >
                    {isConfirming(installConfirmKey)
                      ? occupant
                        ? `Replace ${occupant.title}?`
                        : `Replace P${targetProject}?`
                      : pack.installed
                        ? messages.sounds.reinstall
                        : messages.sounds.install}
                  </Button>

                  {pack.installed && (
                    <Button
                      type="button"
                      size="sm"
                      variant={isConfirming(removeConfirmKey) ? "primary" : "ghost"}
                      disabled={busy}
                      onClick={() => confirmOrRun(removeConfirmKey, () => removePack(pack.name))}
                    >
                      {isConfirming(removeConfirmKey)
                        ? messages.sounds.removeConfirm
                        : messages.sounds.remove}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { SelectField } from "@ep133/ui/select";
