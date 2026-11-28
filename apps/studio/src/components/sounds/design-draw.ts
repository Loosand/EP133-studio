const SCREEN = "#0b0b0c";
const SIGNAL = "#f15a22";
const FAINT = "rgba(235, 232, 222, 0.09)";
const TEXT = "rgba(235, 232, 222, 0.58)";
const LOOP = "rgba(83, 148, 181, 0.24)";
const LOOP_EDGE = "#5394b5";
const SELECTION = "rgba(241, 90, 34, 0.18)";
const MARKER = "#bc487d";

interface ScreenContext {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
}

function prepare(canvas: HTMLCanvasElement): ScreenContext | null {
  const ratio = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const rect = canvas.getBoundingClientRect();
  const width = rect.width || canvas.clientWidth;
  const height = rect.height || canvas.clientHeight;
  if (!width || !height) return null;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.fillStyle = SCREEN;
  context.fillRect(0, 0, width, height);
  return { context, width, height };
}

function drawLabel(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign = "left",
): void {
  context.fillStyle = TEXT;
  context.font = "10px ui-monospace, SF Mono, Menlo, monospace";
  context.textAlign = align;
  context.fillText(text, x, y);
}

export interface DrawWaveOptions {
  loop?: { start: number; end: number } | null;
  markers?: number[];
  selection?: { start: number; end: number } | null;
  playhead?: number | null;
}

export function drawWave(
  canvas: HTMLCanvasElement | null,
  buffer: AudioBuffer | null,
  options: DrawWaveOptions = {},
): void {
  if (!canvas) return;
  const screen = prepare(canvas);
  if (!screen) return;
  const { context, width, height } = screen;
  context.fillStyle = FAINT;
  context.fillRect(0, height / 2, width, 1);
  if (!buffer) return;

  const { loop, markers = [], selection, playhead } = options;
  const frames = Math.max(1, buffer.length);
  const toX = (frame: number) => (frame / frames) * width;

  if (selection && selection.end > selection.start) {
    context.fillStyle = SELECTION;
    context.fillRect(toX(selection.start), 0, toX(selection.end) - toX(selection.start), height);
  }

  if (loop && loop.start >= 0 && loop.end > loop.start) {
    context.fillStyle = LOOP;
    context.fillRect(toX(loop.start), 0, toX(loop.end) - toX(loop.start), height);
    context.fillStyle = LOOP_EDGE;
    context.fillRect(toX(loop.start), 0, 1, height);
    context.fillRect(toX(loop.end), 0, 1, height);
    drawLabel(context, "LOOP", toX(loop.start) + 4, 12);
  }

  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const lane = height / Math.max(1, channels.length);
  context.fillStyle = SIGNAL;
  channels.forEach((data, c) => {
    const middle = lane * c + lane / 2;
    const perPixel = Math.max(1, Math.floor(data.length / width));
    for (let x = 0; x < width; x++) {
      let low = 1;
      let high = -1;
      const first = Math.floor((x / width) * data.length);
      const limit = Math.min(data.length, first + perPixel);
      for (let i = first; i < limit; i++) {
        const sample = data[i] ?? 0;
        if (sample < low) low = sample;
        if (sample > high) high = sample;
      }
      if (high < low) continue;
      const top = middle - high * (lane / 2 - 3);
      context.fillRect(x, top, 1, Math.max(1, middle - low * (lane / 2 - 3) - top));
    }
  });

  context.fillStyle = MARKER;
  markers.forEach((frame, index) => {
    const x = toX(frame);
    context.fillRect(x, 0, 1, height);
    drawLabel(context, String(index + 1), x + 3, height - 4);
  });

  if (playhead !== undefined && playhead !== null) {
    context.fillStyle = "#ebe8de";
    context.fillRect(toX(playhead), 0, 1.5, height);
  }

  drawLabel(context, `${(frames / buffer.sampleRate).toFixed(3)} s`, width - 6, 12, "right");
}

function frequencyX(hz: number, range: [number, number], width: number): number {
  const [low, high] = range;
  return (Math.log(hz / Math.max(1, low)) / Math.log(Math.max(2, high) / Math.max(1, low))) * width;
}

export function drawSpectrum(
  canvas: HTMLCanvasElement | null,
  levels: number[] | undefined,
  range: [number, number] | undefined,
): void {
  if (!canvas) return;
  const screen = prepare(canvas);
  if (!screen || !levels?.length || !range) return;
  const { context, width, height } = screen;
  const top = Math.max(...levels);
  const floor = top - 72;

  for (const hz of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    if (hz < range[0] || hz > range[1]) continue;
    const x = frequencyX(hz, range, width);
    context.fillStyle = FAINT;
    context.fillRect(x, 0, 1, height);
    drawLabel(context, hz >= 1000 ? `${hz / 1000}k` : String(hz), x + 2, height - 4);
  }

  const barWidth = width / levels.length;
  context.fillStyle = SIGNAL;
  levels.forEach((level, index) => {
    const amount = Math.max(0, (level - floor) / Math.max(1, top - floor));
    const barHeight = amount * Math.max(4, height - 16);
    context.fillRect(index * barWidth + 1, height - 14 - barHeight, Math.max(1, barWidth - 2), barHeight);
  });
  drawLabel(context, "72 dB", width - 6, 12, "right");
}

const HEAT_START: readonly [number, number, number] = [11, 11, 12];
const HEAT_END: readonly [number, number, number] = [255, 224, 168];
const HEAT: readonly (readonly [number, number, number])[] = [
  HEAT_START,
  [36, 56, 74],
  [172, 48, 62],
  [241, 90, 34],
  HEAT_END,
];

function heatColor(amount: number): string {
  const position = Math.min(0.999, Math.max(0, amount)) * (HEAT.length - 1);
  const index = Math.floor(position);
  const mix = position - index;
  const a = HEAT[index] ?? HEAT_START;
  const b = HEAT[index + 1] ?? HEAT_END;
  const r = Math.round(a[0] + (b[0] - a[0]) * mix);
  const g = Math.round(a[1] + (b[1] - a[1]) * mix);
  const bl = Math.round(a[2] + (b[2] - a[2]) * mix);
  return `rgb(${r},${g},${bl})`;
}

export function drawSpectrogram(
  canvas: HTMLCanvasElement | null,
  rows: number[][] | undefined,
  range: [number, number] | undefined,
  seconds?: number,
): void {
  if (!canvas) return;
  const screen = prepare(canvas);
  if (!screen || !rows?.length || !rows[0]?.length || !range) return;
  const { context, width, height } = screen;
  const top = Math.max(...rows.map((row) => Math.max(...row)));
  const columnWidth = width / rows.length;
  const bandHeight = height / rows[0].length;

  rows.forEach((row, x) => {
    row.forEach((level, band) => {
      context.fillStyle = heatColor((level - (top - 80)) / 80);
      context.fillRect(
        x * columnWidth,
        height - (band + 1) * bandHeight,
        columnWidth + 0.5,
        bandHeight + 0.5,
      );
    });
  });

  const [low, high] = range;
  for (const hz of [100, 1000, 10000]) {
    if (hz < low || hz > high) continue;
    const y = height - (Math.log(hz / low) / Math.log(high / low)) * height;
    context.fillStyle = FAINT;
    context.fillRect(0, y, width, 1);
    drawLabel(context, hz >= 1000 ? `${hz / 1000}k` : String(hz), 4, y - 3);
  }
  if (seconds !== undefined) {
    drawLabel(context, `${seconds.toFixed(2)} s`, width - 6, height - 4, "right");
  }
}
