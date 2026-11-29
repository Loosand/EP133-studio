import { fetchSampleWav } from "@/api/client";
import type { SampleDirectoryEntry } from "@/api/types";
import { bufferToWav, bytesToBase64 } from "@/audio/preview-output";
import { downloadBlob } from "@/components/ui/download";

export async function encodeSampleFile(file: File) {
  const audio = await new OfflineAudioContext(2, 1, 46875).decodeAudioData(await file.arrayBuffer());
  if (audio.numberOfChannels > 2 || audio.duration > 20) {
    throw new Error(`${file.name}: choose mono or stereo audio up to 20 seconds.`);
  }
  return {
    pcm: bytesToBase64(bufferToWav(audio).subarray(44)),
    channels: audio.numberOfChannels,
    name: file.name.replace(/\.[^.]+$/, "") || file.name,
  };
}

export async function readSampleWave(slot: number, signal: AbortSignal): Promise<AudioBuffer> {
  const { bytes: wav } = await fetchSampleWav(slot, { preview: true, signal });
  const rate = new DataView(wav).getUint32(24, true);
  return new OfflineAudioContext(1, 1, rate).decodeAudioData(wav);
}

function wavName(sound: SampleDirectoryEntry): string {
  const name = sound.name.replace(/[<>:"/\\|?*]/g, "_");
  return `${String(sound.slot).padStart(3, "0")} ${name}.wav`;
}

export async function downloadSamples(sounds: SampleDirectoryEntry[]) {
  const files: Record<string, Uint8Array<ArrayBuffer>> = {};
  for (const sound of sounds) {
    const { bytes } = await fetchSampleWav(sound.slot);
    files[wavName(sound)] = new Uint8Array(bytes);
  }

  const single = sounds[0];
  if (!single) return;
  const isArchive = sounds.length > 1;
  const name = isArchive ? "EP-133 Samples.zip" : wavName(single);
  const bytes = isArchive ? (await import("fflate")).zipSync(files, { level: 0 }) : files[name];
  if (!bytes) return;

  downloadBlob(new Blob([bytes], { type: isArchive ? "application/zip" : "audio/wav" }), name);
}
