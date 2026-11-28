import type { StudioEvent } from "./types";

export function listenEvents(
  onEvent: (event: StudioEvent) => void,
  onStatus: (online: boolean) => void,
): () => void {
  const source = new EventSource("/api/events");
  source.onopen = () => onStatus(true);
  source.onerror = () => onStatus(false);
  source.onmessage = (message) => {
    try {
      onEvent(JSON.parse(message.data) as StudioEvent);
    } catch (error) {
      console.error("bad event", error, message.data);
    }
  };
  return () => {
    source.close();
  };
}
