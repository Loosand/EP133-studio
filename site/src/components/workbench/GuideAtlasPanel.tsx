"use client";

import { useMemo, useState } from "react";
import type { Locale } from "@/lib/content";
import { SCREEN_LAYERS, type ScreenLayerId } from "@/lib/ep133-screen-data";

type Cat = "all" | "mode" | "group" | "transport" | "io";

interface AtlasEntry {
  id: ScreenLayerId;
  cat: Exclude<Cat, "all">;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  combo: string;
  highlights: readonly ScreenLayerId[];
}

const ATLAS_ITEMS: readonly AtlasEntry[] = [
  {
    id: "modeMain",
    cat: "mode",
    nameZh: "MAIN 主模式",
    nameEn: "MAIN Mode",
    descZh: "日常演奏、场景切换与小节定位的默认画面。",
    descEn: "Default performance mode showing current bar, pattern, and scene.",
    combo: "MAIN | SHIFT+MAIN = Commit",
    highlights: ["modeMain", "barBadge"],
  },
  {
    id: "modeSound",
    cat: "mode",
    nameZh: "SOUND 音色编辑",
    nameEn: "SOUND Mode",
    descZh: "调整当前选定打击垫的采样槽位、起止裁剪或参数调制。",
    descEn: "Adjust sample slot assignment, trim points, envelope, and tuning per pad.",
    combo: "SOUND + X/Y | SHIFT+SOUND = Edit",
    highlights: ["modeSound"],
  },
  {
    id: "modeTempo",
    cat: "mode",
    nameZh: "TEMPO 速度节拍",
    nameEn: "TEMPO Mode",
    descZh: "旋转 X/Y 调整全局 BPM (40–240) 与 Swing 摇摆度。",
    descEn: "Dial global BPM (40–240) on Knob X and Swing groove on Knob Y.",
    combo: "TEMPO + X(BPM) / Y(Swing)",
    highlights: ["modeTempo", "bpmBadge", "metronomeIcon"],
  },
  {
    id: "modeSystem",
    cat: "mode",
    nameZh: "SYSTEM 系统设置",
    nameEn: "SYSTEM",
    descZh: "查看 MIDI 通道、输入增益、OS 版本与备份状态。",
    descEn: "Inspect MIDI configuration, sync clock, OS diagnostics, and preferences.",
    combo: "SHIFT + ERASE (SYSTEM)",
    highlights: ["modeSystem"],
  },
  {
    id: "groupA",
    cat: "group",
    nameZh: "GROUP A 鼓组库",
    nameEn: "GROUP A",
    descZh: "信号橙标记主鼓组（MIDI 36–47），含底鼓、军鼓与踩镲。",
    descEn: "Orange badge for main drum pads (MIDI 36–47).",
    combo: "Group A button",
    highlights: ["groupA", "meterA"],
  },
  {
    id: "groupB",
    cat: "group",
    nameZh: "GROUP B 贝斯库",
    nameEn: "GROUP B",
    descZh: "深红标记旋律贝斯与 808 Sub 声部（MIDI 48–59）。",
    descEn: "Red badge for 808 sub bass & pitched basslines (MIDI 48–59).",
    combo: "Group B button",
    highlights: ["groupB", "meterB"],
  },
  {
    id: "groupC",
    cat: "group",
    nameZh: "GROUP C 键音和弦",
    nameEn: "GROUP C",
    descZh: "品红标记电钢和弦、Pluck 与键盘切音（MIDI 60–71）。",
    descEn: "Magenta badge for chords, Rhodes & melodic stabs (MIDI 60–71).",
    combo: "Group C button",
    highlights: ["groupC", "meterC"],
  },
  {
    id: "groupD",
    cat: "group",
    nameZh: "GROUP D FX / 打击",
    nameEn: "GROUP D",
    descZh: "青蓝标记特效扫频、人声切片与打击乐（MIDI 72–83）。",
    descEn: "Blue badge for risers, percussion & vocal chops (MIDI 72–83).",
    combo: "Group D button",
    highlights: ["groupD", "meterD"],
  },
  {
    id: "playIcon",
    cat: "transport",
    nameZh: "PLAY 走带播放",
    nameEn: "PLAY Icon",
    descZh: "内部音序器正在运行并按当前 BPM 推进小节。",
    descEn: "Sequencer transport running in sync with BPM & Swing.",
    combo: "PLAY button / Space",
    highlights: ["playIcon", "barBadge"],
  },
  {
    id: "recIcon",
    cat: "transport",
    nameZh: "RECORD 步进录音",
    nameEn: "RECORD Icon",
    descZh: "实时录音或步进录入已就绪，敲击打击垫即可写入。",
    descEn: "Live or step recording armed—pad taps record directly into steps.",
    combo: "RECORD + Pads",
    highlights: ["recIcon"],
  },
  {
    id: "loopIcon",
    cat: "transport",
    nameZh: "LOOP 循环开关",
    nameEn: "LOOP Indicator",
    descZh: "持续循环当前 Pattern，并在修改时保持小节边界无缝衔接。",
    descEn: "Continuously loops current pattern; swaps cleanly at bar boundary.",
    combo: "LOOP key",
    highlights: ["loopIcon"],
  },
  {
    id: "swingIcon",
    cat: "transport",
    nameZh: "SWING 摇摆微时间",
    nameEn: "SWING Icon",
    descZh: "偶数 16 分音符后移微调（>50%），营造律动弹跳感。",
    descEn: "Offsets even 16th notes past 50% for Boom Bap bounce.",
    combo: "TEMPO + Knob Y",
    highlights: ["swingIcon", "dialY"],
  },
  {
    id: "keysIcon",
    cat: "io",
    nameZh: "KEYS 半音阶键盘",
    nameEn: "KEYS Chromatic",
    descZh: "激活时 12 个打击垫按半音阶排列，可直接演奏 Bass / 旋律。",
    descEn: "Maps the 12 pads across a chromatic scale for pitched melodies.",
    combo: "KEYS toggle",
    highlights: ["keysIcon"],
  },
  {
    id: "faderIcon",
    cat: "io",
    nameZh: "FADER 推子调制",
    nameEn: "FADER Slider",
    descZh: "实时推子正绑定控制当前声部的电平、LPF/HPF 滤波或 FX。",
    descEn: "Vertical fader mapped to group Level, LPF/HPF filter, or FX send.",
    combo: "Hold FADER + Pad legend",
    highlights: ["faderIcon", "fxIcon"],
  },
  {
    id: "midiIcon",
    cat: "io",
    nameZh: "USB MIDI & 立体声",
    nameEn: "MIDI / SYNC / IO",
    descZh: "指示外部 USB-C MIDI / 同步信号以及双声道输出通路在线。",
    descEn: "Shows active USB MIDI I/O sync clock and stereo audio output.",
    combo: "USB-C Cable / MIDI TRS",
    highlights: ["midiIcon", "syncIcon", "stereoIcon", "rightMeterBot", "rightMeterMid", "rightMeterTop"],
  },
];

const LAYER_KEYS = Object.keys(SCREEN_LAYERS) as ScreenLayerId[];

export function GuideAtlasPanel({ locale }: { locale: Locale }) {
  const [cat, setCat] = useState<Cat>("all");
  const [selectedId, setSelectedId] = useState<ScreenLayerId>("modeMain");

  const filtered = useMemo(() => {
    return cat === "all" ? ATLAS_ITEMS : ATLAS_ITEMS.filter((it) => it.cat === cat);
  }, [cat]);

  const activeDoc = ATLAS_ITEMS.find((it) => it.id === selectedId) ?? ATLAS_ITEMS[0];
  const litSet = useMemo(() => new Set<ScreenLayerId>(activeDoc.highlights), [activeDoc]);

  return (
    <div className="space-y-3">
      {/* Live Authentic 890x251 Official SVG Display */}
      <div className="overflow-hidden rounded-[8px] border border-te-ink/20 bg-black shadow-te-sm">
        <svg viewBox="0 0 890 251" role="img" aria-label="EP-133 Super Segment Interactive Atlas" className="block h-auto w-full">
          <rect width="890" height="251" fill="#000000" />
          <rect x="331" y="47" width="144" height="73" rx="5" fill="#0b0b0b" stroke="#1b1a19" strokeWidth="1" />
          {LAYER_KEYS.map((layerId) => {
            const on = litSet.has(layerId);
            const paths = SCREEN_LAYERS[layerId];
            return (
              <g
                key={layerId}
                style={{
                  opacity: on ? 1 : layerId === "ambient" ? 0.08 : 0.14,
                  filter: on ? "drop-shadow(0 0 4px rgba(241, 90, 34, 0.75))" : undefined,
                  transition: "opacity 120ms ease",
                }}
              >
                {paths.map((p) => (
                  <path key={p.id} d={p.d} fill={p.fill} fillRule="evenodd" />
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Category Filter + Icon Chips */}
      <div className="te-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-ink/10 pb-2">
          <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
            {locale === "zh-CN" ? "官方 Super Segment 屏幕图鉴" : "Official Super Segment Icon Atlas"}
          </span>
          <div className="flex flex-wrap gap-1 font-mono text-[10px] font-bold">
            {(
              [
                ["all", locale === "zh-CN" ? "全部" : "All"],
                ["mode", locale === "zh-CN" ? "模式" : "Modes"],
                ["group", locale === "zh-CN" ? "编组" : "Groups"],
                ["transport", locale === "zh-CN" ? "走带" : "Transport"],
                ["io", locale === "zh-CN" ? "调制/接口" : "Mod & IO"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCat(k)}
                className={`rounded-[4px] border px-2 py-0.5 cursor-pointer ${
                  cat === k
                    ? "border-te-ink/25 bg-te-ink text-paper"
                    : "border-te-ink/12 bg-paper-2 text-te-ink-2 hover:bg-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filtered.map((item) => {
            const active = item.id === activeDoc.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                onMouseEnter={() => setSelectedId(item.id)}
                className={`rounded-[5px] border px-2.5 py-1 font-mono text-[10.5px] font-bold transition-colors cursor-pointer ${
                  active
                    ? "border-te-ink/25 bg-te-orange text-te-ink shadow-te-key"
                    : "border-te-ink/12 bg-paper-2 text-te-ink-2 hover:border-te-ink/25 hover:bg-white"
                }`}
              >
                {locale === "zh-CN" ? item.nameZh : item.nameEn}
              </button>
            );
          })}
        </div>

        {/* Selected Icon Inspector */}
        <div className="rounded-[6px] border border-te-ink/12 bg-paper-2/80 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="font-mono text-sm text-te-ink">
              {locale === "zh-CN" ? activeDoc.nameZh : activeDoc.nameEn}
            </strong>
            <code className="rounded-[2px] border border-te-ink/30 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-te-orange">
              {activeDoc.combo}
            </code>
          </div>
          <p className="mt-1.5 leading-relaxed text-te-ink-2">
            {locale === "zh-CN" ? activeDoc.descZh : activeDoc.descEn}
          </p>
        </div>
      </div>
    </div>
  );
}
