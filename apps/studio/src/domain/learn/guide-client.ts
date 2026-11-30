import type { GuideAssetRef, GuideCatalogEntry } from "@/domain/learn/types";

export const LOCAL_GUIDE_BASE = "/__local-guide";

export function resolveRelativePosixPath(baseDocPath: string, href: string): string {
  const cleanHref = href.split("#")[0]?.split("?")[0] ?? "";
  if (!cleanHref) return baseDocPath;
  const baseDirParts = baseDocPath.split("/").slice(0, -1);
  const stack = [...baseDirParts];
  for (const seg of cleanHref.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(seg);
    }
  }
  return stack.join("/");
}

export function rewriteGuideAssetUrl(docPath: string, rawSrc: string): string {
  if (/^(?:https?:|data:|\/__local-guide\/)/i.test(rawSrc)) {
    return rawSrc;
  }
  const resolved = resolveRelativePosixPath(docPath, rawSrc);
  if (resolved.startsWith("assets/")) {
    return `${LOCAL_GUIDE_BASE}/${resolved}`;
  }
  return rawSrc;
}

function stripFencedCodeBlocks(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) out.push(line);
  }
  return out.join("\n");
}

export function extractGuideAssets(markdown: string, docPath: string): GuideAssetRef[] {
  const cleaned = stripFencedCodeBlocks(markdown);
  const seenUrls = new Set<string>();
  const assets: GuideAssetRef[] = [];
  const regex = /!\[([^\]]*)\]\(([^)]+)\)/g;

  for (const match of cleaned.matchAll(regex)) {
    const alt = match[1] ?? "";
    const rawSrc = (match[2] ?? "").trim();
    if (!rawSrc) continue;
    const resolvedPath = /^(?:https?:|data:|\/__local-guide\/)/i.test(rawSrc)
      ? rawSrc
      : resolveRelativePosixPath(docPath, rawSrc);
    const url = rewriteGuideAssetUrl(docPath, rawSrc);
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    assets.push({ rawSrc, resolvedPath, url, alt });
  }

  return assets;
}

export function isValidCatalogEntry(item: unknown): item is GuideCatalogEntry {
  if (typeof item !== "object" || item === null) return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.title === "string" &&
    typeof obj.path === "string" &&
    typeof obj.zhPath === "string"
  );
}

export async function fetchGuideCatalog(
  fetchImpl: typeof fetch = fetch,
): Promise<GuideCatalogEntry[] | null> {
  try {
    const res = await fetchImpl(`${LOCAL_GUIDE_BASE}/catalog.json`);
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (!Array.isArray(data) || data.length === 0 || !data.every(isValidCatalogEntry)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function fetchGuideMarkdown(
  docPath: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  if (!docPath) return null;
  try {
    const res = await fetchImpl(`${LOCAL_GUIDE_BASE}/doc?path=${encodeURIComponent(docPath)}`);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}
