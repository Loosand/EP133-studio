import { PlainButton } from "@ep133/ui/button";
import type * as React from "react";
import { stripGuideBoilerplate } from "@/domain/learn/compiler";
import { resolveBacktickControl } from "@/domain/learn/control-registry";
import { resolveRelativePosixPath, rewriteGuideAssetUrl } from "@/domain/learn/guide-client";
import type { ControlHighlight } from "@/domain/learn/types";

export interface GuideMarkdownViewProps {
  markdown: string;
  docPath: string;
  onNavigateDoc: (resolvedRelPath: string) => void;
  onHoverControl?: (control: ControlHighlight | null) => void;
  onClickControl?: (control: ControlHighlight) => void;
  tableFilter?: string;
  onTableRowClick?: (cells: string[]) => void;
  noTableMatchesLabel?: string;
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  return /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/.test(trimmed);
}

interface InlineContext {
  docPath: string;
  onNavigateDoc: (resolvedRelPath: string) => void;
  onHoverControl?: (control: ControlHighlight | null) => void;
  onClickControl?: (control: ControlHighlight) => void;
}

function renderInline(text: string, ctx: InlineContext, keyPrefix = "in"): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let rest = text;
  let idx = 0;

  while (rest.length > 0) {
    // 1. Clickable image link: [![alt](imgSrc)](href)
    const linkedImgMatch = /^\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)/.exec(rest);
    if (linkedImgMatch) {
      const [, alt, imgSrc, href] = linkedImgMatch;
      const resolvedImg = rewriteGuideAssetUrl(ctx.docPath, imgSrc ?? "");
      const imgEl = (
        <img
          src={resolvedImg}
          alt={alt ?? ""}
          loading="lazy"
          className="inline-block max-h-44 max-w-full rounded-xs border border-line bg-te-white p-1"
        />
      );
      if (href && /^https?:\/\//i.test(href)) {
        nodes.push(
          <a
            key={`${keyPrefix}-${idx++}`}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="inline-block align-middle hover:opacity-90"
          >
            {imgEl}
          </a>,
        );
      } else if (href?.split("#")[0]?.endsWith(".md")) {
        const targetDoc = resolveRelativePosixPath(ctx.docPath, href);
        nodes.push(
          <PlainButton
            key={`${keyPrefix}-${idx++}`}
            type="button"
            onClick={() => ctx.onNavigateDoc(targetDoc)}
            className="inline-block cursor-pointer align-middle hover:opacity-90"
          >
            {imgEl}
          </PlainButton>,
        );
      } else {
        nodes.push(<span key={`${keyPrefix}-${idx++}`}>{imgEl}</span>);
      }
      rest = rest.slice(linkedImgMatch[0].length);
      continue;
    }

    // 2. Standalone inline image: ![alt](src)
    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)/.exec(rest);
    if (imgMatch) {
      const [, alt, src] = imgMatch;
      const resolvedImg = rewriteGuideAssetUrl(ctx.docPath, src ?? "");
      nodes.push(
        <figure
          key={`${keyPrefix}-${idx++}`}
          className="my-2 overflow-hidden rounded-sm border border-line bg-te-white p-2"
        >
          <img
            src={resolvedImg}
            alt={alt ?? ""}
            loading="lazy"
            className="mx-auto block h-auto max-h-60 max-w-full"
          />
        </figure>,
      );
      rest = rest.slice(imgMatch[0].length);
      continue;
    }

    // 3. Markdown link: [label](href)
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)/.exec(rest);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const targetHref = href ?? "";
      const cleanPath = targetHref.split("#")[0] ?? "";
      if (cleanPath.endsWith(".md")) {
        const resolved = resolveRelativePosixPath(ctx.docPath, cleanPath);
        nodes.push(
          <PlainButton
            key={`${keyPrefix}-${idx++}`}
            type="button"
            onClick={() => ctx.onNavigateDoc(resolved)}
            className="inline cursor-pointer font-medium text-te-orange underline decoration-te-orange/45 underline-offset-2 hover:decoration-te-orange"
          >
            {renderInline(label ?? "", ctx, `${keyPrefix}-lnk-${idx}`)}
          </PlainButton>,
        );
      } else if (/^https?:\/\//i.test(targetHref)) {
        nodes.push(
          <a
            key={`${keyPrefix}-${idx++}`}
            href={targetHref}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-te-ink underline decoration-te-ink/35 underline-offset-2 hover:text-te-orange"
          >
            {renderInline(label ?? "", ctx, `${keyPrefix}-ext-${idx}`)}
          </a>,
        );
      } else {
        nodes.push(
          <span key={`${keyPrefix}-${idx++}`} className="font-medium text-te-ink">
            {label}
          </span>,
        );
      }
      rest = rest.slice(linkMatch[0].length);
      continue;
    }

    // 4. Inline code: `code` (interactive hardware keycap when mapped)
    const codeMatch = /^`([^`]+)`/.exec(rest);
    if (codeMatch) {
      const token = codeMatch[1] ?? "";
      const controlId = resolveBacktickControl(token);
      if (controlId && (ctx.onHoverControl || ctx.onClickControl)) {
        const hl: ControlHighlight = { id: controlId, intent: "press" };
        nodes.push(
          <PlainButton
            key={`${keyPrefix}-${idx++}`}
            type="button"
            data-control-token={controlId}
            onMouseEnter={() => ctx.onHoverControl?.(hl)}
            onMouseLeave={() => ctx.onHoverControl?.(null)}
            onFocus={() => ctx.onHoverControl?.(hl)}
            onBlur={() => ctx.onHoverControl?.(null)}
            onClick={() => ctx.onClickControl?.(hl)}
            className="mx-0.5 inline-flex cursor-pointer items-center bg-transparent p-0 align-baseline"
          >
            <kbd className="inline-flex items-center rounded-xs border border-line-strong bg-paper-2 px-1.5 py-0.5 font-mono text-xs leading-tight font-bold text-te-ink shadow-te-key transition-colors hover:border-te-orange">
              {token}
            </kbd>
          </PlainButton>,
        );
      } else {
        nodes.push(
          <kbd
            key={`${keyPrefix}-${idx++}`}
            className="mx-0.5 inline-flex items-center rounded-xs border border-line-strong bg-paper-2 px-1.5 py-0.5 font-mono text-xs leading-tight font-bold text-te-ink shadow-te-key"
          >
            {token}
          </kbd>,
        );
      }
      rest = rest.slice(codeMatch[0].length);
      continue;
    }

    // 5. Bold: **text**
    const boldMatch = /^\*\*([^*]+)\*\*/.exec(rest);
    if (boldMatch) {
      nodes.push(
        <strong key={`${keyPrefix}-${idx++}`} className="font-semibold text-te-ink">
          {renderInline(boldMatch[1] ?? "", ctx, `${keyPrefix}-b-${idx}`)}
        </strong>,
      );
      rest = rest.slice(boldMatch[0].length);
      continue;
    }

    // 6. Italic: *text*
    const italicMatch = /^\*([^*]+)\*/.exec(rest);
    if (italicMatch) {
      nodes.push(
        <em key={`${keyPrefix}-${idx++}`} className="italic">
          {renderInline(italicMatch[1] ?? "", ctx, `${keyPrefix}-i-${idx}`)}
        </em>,
      );
      rest = rest.slice(italicMatch[0].length);
      continue;
    }

    // Consume plain text until next special token
    const nextSpecial = rest.slice(1).search(/[![`*]/) + 1;
    if (nextSpecial <= 0) {
      nodes.push(rest);
      break;
    }
    nodes.push(rest.slice(0, nextSpecial));
    rest = rest.slice(nextSpecial);
  }

  return nodes;
}

export function GuideMarkdownView({
  markdown,
  docPath,
  onNavigateDoc,
  onHoverControl,
  onClickControl,
  tableFilter = "",
  onTableRowClick,
  noTableMatchesLabel = "No matching rows.",
}: GuideMarkdownViewProps) {
  const lines = stripGuideBoilerplate(markdown).split("\n");
  const ctx: InlineContext = { docPath, onNavigateDoc, onHoverControl, onClickControl };
  const filterNorm = tableFilter.trim().toLowerCase();
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={`pre-${i}`}
          className="my-2 overflow-x-auto rounded-sm border border-line bg-te-plate p-2.5 font-mono text-xs leading-relaxed text-te-ink"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-3 border-t border-te-line-soft" />);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1]?.length ?? 1;
      const text = headingMatch[2] ?? "";
      if (level === 1) {
        blocks.push(
          <h2 key={`h-${i}`} className="mb-2 text-base font-bold tracking-tight text-te-ink">
            {renderInline(text, ctx, `h1-${i}`)}
          </h2>,
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={`h-${i}`}
            className="mt-4 mb-1.5 border-t border-te-line-soft pt-3 text-sm font-bold text-te-ink first:mt-0 first:border-t-0 first:pt-0"
          >
            {renderInline(text, ctx, `h2-${i}`)}
          </h3>,
        );
      } else if (level === 3) {
        blocks.push(
          <h4 key={`h-${i}`} className="mt-3 mb-1 text-xs font-bold text-te-ink">
            {renderInline(text, ctx, `h3-${i}`)}
          </h4>,
        );
      } else {
        blocks.push(
          <h5
            key={`h-${i}`}
            className="mt-2.5 mb-1 font-mono text-xs font-bold uppercase tracking-wider text-te-ink-2"
          >
            {renderInline(text, ctx, `h4-${i}`)}
          </h5>,
        );
      }
      i += 1;
      continue;
    }

    // Pipe table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? "")) {
      const headers = parseTableRow(trimmed);
      const tableStartLine = i;
      i += 2;
      const rows: Array<{
        rowId: string;
        rawCells: string[];
        cells: Array<{ colId: string; text: string }>;
      }> = [];
      let rowNum = 0;
      while (i < lines.length) {
        const rowLine = (lines[i] ?? "").trim();
        if (!rowLine?.includes("|")) break;
        const parsedRow = parseTableRow(rowLine);
        rows.push({
          rowId: `tr-${tableStartLine}-${rowNum}`,
          rawCells: parsedRow,
          cells: headers.map((_, colPos) => ({
            colId: `td-${tableStartLine}-${rowNum}-${colPos}`,
            text: parsedRow[colPos] ?? "",
          })),
        });
        rowNum += 1;
        i += 1;
      }

      const visibleRows = filterNorm
        ? rows.filter((row) => row.rawCells.some((cell) => cell.toLowerCase().includes(filterNorm)))
        : rows;

      const headerEntries = headers.map((cell, colPos) => ({
        colId: `th-${tableStartLine}-${colPos}`,
        text: cell,
      }));
      blocks.push(
        <div key={`tbl-${i}`} className="my-2.5 overflow-x-auto rounded-sm border border-line bg-te-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-te-plate font-mono text-xs font-bold text-te-ink">
              <tr>
                {headerEntries.map((cell) => (
                  <th key={cell.colId} className="border-b border-line px-2.5 py-1.5">
                    {renderInline(cell.text, ctx, cell.colId)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-te-line-soft bg-te-white text-te-ink-2">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(headers.length, 1)} className="px-2.5 py-3 text-center text-te-muted">
                    {noTableMatchesLabel}
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={row.rowId}
                    onClick={onTableRowClick ? () => onTableRowClick(row.rawCells) : undefined}
                    className={onTableRowClick ? "cursor-pointer hover:bg-te-orange-soft/35" : undefined}
                  >
                    {row.cells.map((cell) => (
                      <td key={cell.colId} className="px-2.5 py-1.5 align-top font-num">
                        {renderInline(cell.text, ctx, cell.colId)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 rounded-r-sm border-l-2 border-te-orange bg-te-orange-soft/45 px-3 py-2 text-xs leading-relaxed text-te-ink-2"
        >
          {renderInline(quoteLines.join(" "), ctx, `bq-${i}`)}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const listStart = i;
      const items: Array<{ key: string; text: string }> = [];
      let itemNum = 0;
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i] ?? "")) {
        items.push({
          key: `ul-${listStart}-${itemNum++}`,
          text: (lines[i] ?? "").trim().replace(/^[-*]\s+/, ""),
        });
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-te-ink-2">
          {items.map((item) => (
            <li key={item.key}>{renderInline(item.text, ctx, item.key)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const listStart = i;
      const items: Array<{ key: string; text: string }> = [];
      let itemNum = 0;
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? "")) {
        items.push({
          key: `ol-${listStart}-${itemNum++}`,
          text: (lines[i] ?? "").trim().replace(/^\d+\.\s+/, ""),
        });
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-te-ink-2"
        >
          {items.map((item) => (
            <li key={item.key}>{renderInline(item.text, ctx, item.key)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Standalone image line
    const soloImageMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (soloImageMatch) {
      const [, alt, src] = soloImageMatch;
      const resolvedImg = rewriteGuideAssetUrl(docPath, src ?? "");
      blocks.push(
        <figure
          key={`fig-${i}`}
          className="my-2 overflow-hidden rounded-sm border border-line bg-te-white p-2"
        >
          <img
            src={resolvedImg}
            alt={alt ?? ""}
            loading="lazy"
            className="mx-auto block h-auto max-h-60 max-w-full"
          />
        </figure>,
      );
      i += 1;
      continue;
    }

    // Paragraph (join consecutive plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = (lines[i] ?? "").trim();
      if (
        !cur ||
        cur.startsWith("#") ||
        cur.startsWith(">") ||
        cur.startsWith("```") ||
        /^[-*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^(?:-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^!\[([^\]]*)\]\(([^)]+)\)$/.test(cur) ||
        (cur.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? ""))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push(
        <p key={`p-${i}`} className="my-1.5 text-xs leading-relaxed text-te-ink-2">
          {renderInline(paraLines.join(" "), ctx, `p-${i}`)}
        </p>,
      );
    }
  }

  return <article className="space-y-1">{blocks}</article>;
}
