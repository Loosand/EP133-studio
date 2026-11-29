import { httpTransport } from "./http-transport";
import type { ScoreFormat, StudioTransport } from "./transport";

export { CommandError } from "./transport";

let studioTransport: StudioTransport = httpTransport;

export function setStudioTransport(next: StudioTransport): void {
  studioTransport = next;
}

export function getStudioTransport(): StudioTransport {
  return studioTransport;
}

export const command: StudioTransport["command"] = (name, body) => studioTransport.command(name, body);

export const getState: StudioTransport["getState"] = () => studioTransport.getState();

export const listenEvents: StudioTransport["listenEvents"] = (onEvent, onStatus) =>
  studioTransport.listenEvents(onEvent, onStatus);

export const exportScore = (format: ScoreFormat, what: string) => studioTransport.exportScore(format, what);

export const fetchSampleWav: StudioTransport["fetchSampleWav"] = (slot, options) =>
  studioTransport.fetchSampleWav(slot, options);
