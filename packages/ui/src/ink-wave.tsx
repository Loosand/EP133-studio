import * as React from "react";
import { cn } from "./cn";

export function extractWaveEnvelope(
  samples: Float32Array | readonly number[],
  buckets = 48,
): number[] {
  const count = Math.max(4, Math.floor(buckets));
  const length = samples.length;
  if (length === 0) {
    return Array.from({ length: count }, () => 0);
  }

  const raw: number[] = [];
  let maxPeak = 0;

  for (let i = 0; i < count; i++) {
    const start = Math.floor((i / count) * length);
    const end = Math.max(start + 1, Math.floor(((i + 1) / count) * length));
    let peak = 0;
    for (let j = start; j < end && j < length; j++) {
      const abs = Math.abs(samples[j] ?? 0);
      if (abs > peak) peak = abs;
    }
    raw.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  if (maxPeak <= 0) return raw.map(() => 0);
  return raw.map((v) => Math.min(1, Math.max(0, v / maxPeak)));
}

function buildSymmetricEnvelopePath(
  peaks: readonly number[],
  width: number,
  centerY: number,
  maxAmplitude: number,
): string {
  const count = peaks.length;
  if (count === 0) return "";
  const stepX = count > 1 ? width / (count - 1) : width;

  const upper: string[] = [];
  const lower: string[] = [];

  for (let i = 0; i < count; i++) {
    const x = Number((i * stepX).toFixed(2));
    const amp = Math.min(1, Math.max(0, peaks[i] ?? 0)) * maxAmplitude;
    const yTop = Number((centerY - amp).toFixed(2));
    const yBot = Number((centerY + amp).toFixed(2));
    upper.push(`${i === 0 ? "M" : "L"} ${x} ${yTop}`);
    lower.unshift(`L ${x} ${yBot}`);
  }

  return `${upper.join(" ")} ${lower.join(" ")} Z`;
}

export interface InkWaveProps {
  peaks: readonly number[];
  stereo?: boolean;
  progress?: number;
  framed?: boolean;
  height?: number;
  className?: string;
}

export function InkWave({
  peaks,
  stereo = false,
  progress,
  framed = false,
  height = 32,
  className,
}: InkWaveProps) {
  const clipId = React.useId();
  const viewWidth = 240;
  const viewHeight = Math.max(20, height);
  const clampedProgress =
    progress !== undefined ? Math.min(1, Math.max(0, progress)) : undefined;

  const normalizedPeaks =
    peaks.length > 0 ? peaks : [0.08, 0.22, 0.72, 0.4, 0.9, 0.35, 0.18, 0.52, 0.14, 0.06];

  const paths = React.useMemo(() => {
    if (stereo) {
      const topCenter = viewHeight * 0.28;
      const botCenter = viewHeight * 0.72;
      const amp = viewHeight * 0.22;
      return [
        {
          centerY: topCenter,
          d: buildSymmetricEnvelopePath(normalizedPeaks, viewWidth, topCenter, amp),
        },
        {
          centerY: botCenter,
          d: buildSymmetricEnvelopePath(
            normalizedPeaks.map((v, idx) => (idx % 2 === 0 ? v * 0.92 : Math.min(1, v * 1.04))),
            viewWidth,
            botCenter,
            amp,
          ),
        },
      ];
    }

    const center = viewHeight * 0.5;
    const amp = viewHeight * 0.42;
    return [
      {
        centerY: center,
        d: buildSymmetricEnvelopePath(normalizedPeaks, viewWidth, center, amp),
      },
    ];
  }, [normalizedPeaks, stereo, viewHeight]);

  return (
    <div
      data-slot="ink-wave"
      className={cn(
        "relative w-full overflow-hidden",
        framed && "rounded-sm border border-te-ink bg-paper-2 px-1.5 py-0.5",
        className,
      )}
    >
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="block"
      >
        {clampedProgress !== undefined ? (
          <defs>
            <clipPath id={clipId}>
              <rect x={0} y={0} width={viewWidth * clampedProgress} height={viewHeight} />
            </clipPath>
          </defs>
        ) : null}

        {paths.map((track, idx) => (
          <g key={idx}>
            <line
              x1={0}
              y1={track.centerY}
              x2={viewWidth}
              y2={track.centerY}
              stroke="var(--color-te-ink)"
              strokeOpacity={0.65}
              strokeWidth={1}
            />
            <path d={track.d} fill="var(--color-te-ink)" />
          </g>
        ))}

        {clampedProgress !== undefined ? (
          <g clipPath={`url(#${clipId})`}>
            {paths.map((track, idx) => (
              <g key={`played-${idx}`}>
                <line
                  x1={0}
                  y1={track.centerY}
                  x2={viewWidth}
                  y2={track.centerY}
                  stroke="var(--color-te-orange)"
                  strokeWidth={1}
                />
                <path d={track.d} fill="var(--color-te-orange)" />
              </g>
            ))}
          </g>
        ) : null}
      </svg>
    </div>
  );
}
