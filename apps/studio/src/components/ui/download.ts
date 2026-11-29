import type { BinaryAsset } from "@/api/transport";
import { studioToaster } from "@/components/ui/toast";

export async function downloadAsset(request: Promise<BinaryAsset>) {
  try {
    const { bytes, filename, mime } = await request;
    downloadBlob(new Blob([bytes], { type: mime }), filename);
  } catch (error) {
    studioToaster.error("exportFailed", error);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
