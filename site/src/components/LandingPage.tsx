"use client";

import { ArrowLeftRightIcon, ArrowRightIcon, CheckIcon, CopyIcon, GlobeIcon, SparklesIcon, TerminalIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { HeroEp133Unit } from "@/components/HeroEp133Unit";
import { InteractiveWorkbench, type WorkbenchTabId } from "@/components/InteractiveWorkbench";
import { type Locale, SITE_COPY } from "@/lib/content";
import { useDemoSequencer } from "@/lib/use-demo-sequencer";

const AGENT_CHIPS = ["Claude Code", "Cursor", "Antigravity", "Windsurf", "Codex", "Any MCP"] as const;

export function LandingPage() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTabId>("beat");
  const [isGuide, setIsGuide] = useState(true);
  const [highlightedPad, setHighlightedPad] = useState<string | null>(null);
  const [activeClient, setActiveClient] = useState(0);
  const [copied, setCopied] = useState(false);

  const seq = useDemoSequencer();
  const copy = SITE_COPY[locale];
  const currentClient = copy.setup.clients[activeClient] ?? copy.setup.clients[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentClient.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Sticky Teenage Engineering Top Nav */}
      <header className="sticky top-0 z-30 border-b-[2px] border-te-ink bg-te-chassis/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <a href="#top" className="flex items-center gap-2 no-underline">
            <span className="te-key inline-flex size-7 items-center justify-center bg-te-orange font-mono text-xs font-black text-te-ink">
              EP
            </span>
            <div className="leading-tight">
              <span className="block font-mono text-xs font-bold uppercase tracking-[0.09em] text-te-ink">
                EP-133 STUDIO
              </span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.11em] text-te-muted">
                ANY AGENT × K.O. II
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-5 font-mono text-xs font-semibold text-te-ink-2 md:flex">
            <a href="#sync" className="hover:text-te-ink">
              {copy.nav.sync}
            </a>
            <a href="#showcase" className="hover:text-te-ink">
              {copy.nav.showcase}
            </a>
            <a href="#modes" className="hover:text-te-ink">
              {copy.nav.modes}
            </a>
            <a href="#setup" className="hover:text-te-ink">
              {copy.nav.install}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/studio"
              className="te-key inline-flex items-center gap-1.5 bg-te-orange px-3 py-1 font-mono text-[11px] font-bold text-te-ink hover:brightness-95"
            >
              <span>{locale === "zh-CN" ? "进入 Studio" : "Launch Studio"}</span>
              <ArrowRightIcon className="size-3" />
            </Link>

            <button
              type="button"
              onClick={() => setLocale((l) => (l === "zh-CN" ? "en" : "zh-CN"))}
              aria-label="Toggle language"
              className="te-key inline-flex items-center gap-1.5 bg-paper px-2.5 py-1 font-mono text-[11px] font-bold text-te-ink hover:bg-white cursor-pointer"
            >
              <GlobeIcon className="size-3.5 text-te-orange" />
              {locale === "zh-CN" ? "中文 / EN" : "EN / 中文"}
            </button>

            <a
              href="https://github.com/Loosand/EP133-studio"
              target="_blank"
              rel="noreferrer"
              className="te-key hidden sm:inline-flex items-center gap-1.5 bg-te-ink px-2.5 py-1 font-mono text-[11px] font-bold text-paper hover:opacity-90"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-current">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              <span>{copy.nav.github}</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 pb-12 pt-8 lg:grid-cols-12 lg:pt-10">
          <div className="space-y-5 lg:col-span-6 lg:pt-4">
            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-te-ink bg-te-orange-soft px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-[0.06em] text-te-ink">
              <SparklesIcon className="size-3 text-te-orange" />
              {copy.hero.badge}
            </span>

            <h1 className="text-3xl font-black leading-[1.14] tracking-tight text-te-ink sm:text-4xl lg:text-[42px]">
              <span className="block">{copy.hero.titleTop}</span>
              <span className="mt-1 block text-te-orange">{copy.hero.titleAccent}</span>
            </h1>

            <p className="max-w-xl text-[15px] leading-relaxed text-te-ink-2">{copy.hero.subtitle}</p>

            {/* Agent Compatibility Chips */}
            <div className="flex flex-wrap gap-1.5">
              {AGENT_CHIPS.map((agent) => (
                <span
                  key={agent}
                  className="rounded-[2px] border border-te-ink/40 bg-paper px-2 py-0.5 font-mono text-[10.5px] font-bold text-te-ink"
                >
                  {agent}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/studio"
                className="te-key inline-flex items-center gap-2 bg-te-orange px-4 py-2.5 font-mono text-xs font-bold text-te-ink hover:brightness-95"
              >
                <SparklesIcon className="size-3.5" />
                {copy.hero.ctaPrimary}
                <ArrowRightIcon className="size-3.5" />
              </Link>

              <a
                href="#setup"
                className="te-key inline-flex items-center gap-2 bg-paper px-4 py-2.5 font-mono text-xs font-bold text-te-ink hover:bg-white"
              >
                <TerminalIcon className="size-3.5" />
                {copy.hero.ctaSecondary}
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
              {copy.hero.stats.map((st) => (
                <div key={st.k} className="rounded-[3px] border-[1.5px] border-te-ink bg-paper p-2.5 shadow-te-sm">
                  <div className="font-mono text-[10px] font-bold uppercase text-te-orange">{st.k}</div>
                  <div className="mt-0.5 text-xs font-bold text-te-ink">{st.v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 1:1 Authentic EP-133 K.O. II Simulator */}
          <div className="lg:col-span-6">
            <HeroEp133Unit
              locale={locale}
              playing={seq.playing}
              loop={seq.loop}
              bpm={seq.bpm}
              swing={seq.swing}
              presetId={seq.presetId}
              currentStep={seq.currentStep}
              highlightedPad={highlightedPad}
              onHighlightPad={setHighlightedPad}
              onTogglePlay={seq.togglePlay}
              onToggleLoop={seq.toggleLoop}
              onChangeBpm={seq.setBpm}
              onChangeSwing={seq.setSwing}
              onSelectPreset={(id) => seq.selectPreset(id, false)}
              onRecordPadHit={seq.recordPadHit}
              onNavigateWorkbenchTab={setWorkbenchTab}
            />
          </div>
        </section>

        {/* Bidirectional Hardware Sync */}
        <section id="sync" className="border-t-[1.5px] border-te-ink bg-paper-2/65 py-12">
          <div className="mx-auto max-w-6xl space-y-6 px-4">
            <div className="max-w-2xl space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
                {copy.sync.eyebrow}
              </div>
              <h2 className="text-2xl font-black tracking-tight text-te-ink sm:text-3xl">{copy.sync.title}</h2>
              <p className="text-sm leading-relaxed text-te-ink-2">{copy.sync.desc}</p>
            </div>

            <div className="grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
              {copy.sync.nodes.map((node, idx) => (
                <div key={node.tag} className="contents">
                  <div className="te-card flex flex-col justify-between p-4">
                    <div className="space-y-2">
                      <span className="inline-block rounded-[2px] bg-te-ink px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-paper">
                        {node.tag}
                      </span>
                      <h3 className="text-base font-bold text-te-ink">{node.title}</h3>
                      <p className="text-xs leading-relaxed text-te-ink-2">{node.body}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-paper-3 pt-3">
                      {node.chips.map((c) => (
                        <code
                          key={c}
                          className="rounded-[2px] border border-te-ink/35 bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink"
                        >
                          {c}
                        </code>
                      ))}
                    </div>
                  </div>
                  {idx < copy.sync.nodes.length - 1 ? (
                    <div className="hidden md:flex items-center justify-center text-te-orange" aria-hidden="true">
                      <span className="inline-flex size-7 items-center justify-center rounded-full border-[1.5px] border-te-ink bg-paper shadow-te-key">
                        <ArrowLeftRightIcon className="size-3.5" />
                      </span>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {copy.sync.highlights.map((h) => (
                <div key={h.title} className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-4 shadow-te-sm">
                  <span className="inline-block rounded-[2px] bg-te-orange px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-te-ink">
                    {h.badge}
                  </span>
                  <h3 className="mt-2 text-sm font-bold text-te-ink">{h.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-te-ink-2">{h.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Full Interactive 4-View KOII Studio Workbench Replica */}
        <section id="showcase" className="mx-auto max-w-6xl space-y-6 px-4 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
                {copy.showcase.eyebrow}
              </div>
              <h2 className="text-2xl font-black tracking-tight text-te-ink sm:text-3xl">{copy.showcase.title}</h2>
              <p className="text-sm leading-relaxed text-te-ink-2">{copy.showcase.desc}</p>
            </div>
            <Link
              href="/studio"
              className="te-key inline-flex items-center gap-2 bg-te-ink px-4 py-2.5 font-mono text-xs font-bold text-paper hover:opacity-90 shrink-0"
            >
              <span>{locale === "zh-CN" ? "进入完整全屏 Web Studio" : "Open Full-Screen /studio"}</span>
              <ArrowRightIcon className="size-3.5 text-te-orange" />
            </Link>
          </div>

          <InteractiveWorkbench
            locale={locale}
            activeTab={workbenchTab}
            onChangeTab={setWorkbenchTab}
            isGuide={isGuide}
            onToggleGuide={() => setIsGuide((v) => !v)}
            playing={seq.playing}
            loop={seq.loop}
            bpm={seq.bpm}
            swing={seq.swing}
            currentStep={seq.currentStep}
            presetId={seq.presetId}
            patternName={seq.patternName}
            tracks={seq.tracks}
            highlightedPad={highlightedPad}
            onHighlightPad={setHighlightedPad}
            onTogglePlay={seq.togglePlay}
            onToggleLoop={seq.toggleLoop}
            onSelectPreset={seq.selectPreset}
            onChangeBpm={seq.setBpm}
            onChangeSwing={seq.setSwing}
            onUpdateStep={seq.updateStep}
          />
        </section>

        {/* Beginner & Pro Signature Modes */}
        <section id="modes" className="border-t-[1.5px] border-te-ink bg-paper-2/65 py-12">
          <div className="mx-auto max-w-6xl space-y-6 px-4">
            <div className="max-w-2xl space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
                {copy.modes.eyebrow}
              </div>
              <h2 className="text-2xl font-black tracking-tight text-te-ink sm:text-3xl">{copy.modes.title}</h2>
              <p className="text-sm text-te-ink-2">{copy.modes.desc}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {copy.modes.cards.map((card) => (
                <div key={card.tag} className="te-card p-4">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-orange">
                    {card.tag}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-te-ink">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-te-ink-2">{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 1-Minute Setup for Any MCP Agent */}
        <section id="setup" className="mx-auto max-w-6xl space-y-6 px-4 py-12">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
              {copy.setup.eyebrow}
            </div>
            <h2 className="text-2xl font-black tracking-tight text-te-ink sm:text-3xl">{copy.setup.title}</h2>
            <p className="text-sm text-te-ink-2">{copy.setup.desc}</p>
          </div>

          <div className="te-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-te-ink bg-paper-2 px-3 py-2">
              <div className="flex flex-wrap gap-1.5">
                {copy.setup.clients.map((cl, idx) => (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => setActiveClient(idx)}
                    className={`rounded-[2px] border border-te-ink px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
                      activeClient === idx ? "bg-te-orange text-te-ink" : "bg-paper text-te-ink-2 hover:bg-white"
                    }`}
                  >
                    {cl.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="te-key inline-flex items-center gap-1.5 bg-te-ink px-2.5 py-1 font-mono text-[11px] font-bold text-paper cursor-pointer"
              >
                {copied ? <CheckIcon className="size-3 text-te-orange" /> : <CopyIcon className="size-3" />}
                {copied ? copy.setup.copied : copy.setup.copy}
              </button>
            </div>

            <div className="space-y-2 p-4">
              <p className="text-xs text-te-ink-2">{currentClient.note}</p>
              <pre className="overflow-x-auto rounded-[3px] border border-te-ink bg-black p-3.5 font-mono text-xs leading-relaxed text-paper">
                <code>{currentClient.code}</code>
              </pre>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-[2px] border-te-ink bg-te-chassis py-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-te-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <strong className="font-mono text-te-ink">EP-133 STUDIO</strong> — {copy.footer.tagline}
            <p className="mt-0.5 text-[11px] text-te-muted">{copy.footer.trademark}</p>
          </div>
          <div className="shrink-0 font-mono text-[11px] text-te-ink">
            <a href="https://github.com/Loosand/EP133-studio" target="_blank" rel="noreferrer" className="underline">
              {copy.footer.credits}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
