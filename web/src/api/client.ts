import type { ApiResponse, CommandMap, CommandName, FullState, NotationIssue } from "./types";

export class CommandError extends Error {
  readonly issues: NotationIssue[];

  constructor(message: string, issues?: NotationIssue[]) {
    super(message);
    this.name = "CommandError";
    this.issues = issues ?? [];
  }
}

export async function command<K extends CommandName>(
  name: K,
  body: CommandMap[K]["req"] = {} as CommandMap[K]["req"],
): Promise<CommandMap[K]["res"]> {
  const response = await fetch(`/api/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Koii-Studio": "1" },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as ApiResponse<CommandMap[K]["res"]>;
  if (!data.ok) throw new CommandError(data.error, data.issues);
  return data.result;
}

export async function getState(): Promise<FullState> {
  const response = await fetch("/api/state", { cache: "no-store" });
  const data = (await response.json()) as ApiResponse<FullState>;
  if (!data.ok) throw new CommandError(data.error);
  return data.result;
}

export function midiUrl(what: string): string {
  return `/api/midi?what=${encodeURIComponent(what)}`;
}

export function musicxmlUrl(what: string): string {
  return `/api/musicxml?what=${encodeURIComponent(what)}`;
}

export function sampleWavUrl(slot: number): string {
  return `/api/sample.wav?slot=${encodeURIComponent(String(slot))}`;
}
