"use client";

import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  InfoIcon,
  SparklesIcon,
  TerminalIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { HeroEp133Unit } from "@/components/HeroEp133Unit";
import { InteractiveWorkbench, type WorkbenchTabId } from "@/components/InteractiveWorkbench";
import { type Locale, OFFICIAL_EP133_URL, SITE_COPY } from "@/lib/content";
import { useDemoSequencer } from "@/lib/use-demo-sequencer";

type AgentId = "claude" | "cursor" | "antigravity" | "windsurf" | "codex" | "mcp";

const AGENT_CHIPS: ReadonlyArray<{ id: AgentId; name: string }> = [
  { id: "claude", name: "Claude Code" },
  { id: "cursor", name: "Cursor" },
  { id: "antigravity", name: "Antigravity" },
  { id: "windsurf", name: "Windsurf" },
  { id: "codex", name: "Codex" },
  { id: "mcp", name: "Any MCP" },
];

function AgentMark({ id }: { id: AgentId }) {
  if (id === "mcp") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4 shrink-0 text-te-ink"
      >
        <path d="M3.5 12.2 11.4 4.3a3.15 3.15 0 0 1 4.45 4.45l-5.6 5.6" />
        <path d="M6.7 15.4 14.6 7.5a3.15 3.15 0 0 1 4.45 4.45l-6.35 6.35a1.5 1.5 0 0 0 0 2.12l1.05 1.05" />
        <path d="M12.2 12.4 7.7 16.9" />
      </svg>
    );
  }

  return (
    <Image
      src={`/icons/agents/${id}.png`}
      alt=""
      width={16}
      height={16}
      className="size-4 shrink-0 rounded-[3px] object-contain"
    />
  );
}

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
      {/* Sticky Architectural Top Nav */}
      <header className="sticky top-0 z-30 border-b border-te-ink/12 bg-ground/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            onClick={(e) => {
              if (typeof window !== "undefined" && window.location.pathname === "/") {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="group flex items-center gap-2.5 no-underline"
          >
            <span className="te-key inline-flex size-7 items-center justify-center rounded-[5px] bg-te-orange font-mono text-xs font-black text-te-ink transition-transform group-hover:-translate-y-[1px]">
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
          </Link>

          <nav className="hidden items-center gap-1 font-mono text-xs font-semibold text-te-ink-2 md:flex">
            <a href="#sync" className="rounded-[5px] px-2.5 py-1 transition-colors hover:bg-te-ink/5 hover:text-te-ink">
              {copy.nav.sync}
            </a>
            <a href="#showcase" className="rounded-[5px] px-2.5 py-1 transition-colors hover:bg-te-ink/5 hover:text-te-ink">
              {copy.nav.showcase}
            </a>
            <a href="#modes" className="rounded-[5px] px-2.5 py-1 transition-colors hover:bg-te-ink/5 hover:text-te-ink">
              {copy.nav.modes}
            </a>
            <a href="#setup" className="rounded-[5px] px-2.5 py-1 transition-colors hover:bg-te-ink/5 hover:text-te-ink">
              {copy.nav.install}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/studio"
              className="te-key inline-flex items-center gap-1.5 bg-te-orange px-3 py-1.5 font-mono text-[11px] font-bold text-te-ink hover:brightness-95"
            >
              <span>{locale === "zh-CN" ? "进入 Studio" : "Launch Studio"}</span>
              <ArrowRightIcon className="size-3" />
            </Link>

            <button
              type="button"
              onClick={() => setLocale((l) => (l === "zh-CN" ? "en" : "zh-CN"))}
              aria-label="Toggle language"
              className="te-key inline-flex items-center gap-1.5 bg-paper px-2.5 py-1.5 font-mono text-[11px] font-bold text-te-ink hover:bg-white cursor-pointer"
            >
              <GlobeIcon className="size-3.5 text-te-orange" />
              {locale === "zh-CN" ? "中文 / EN" : "EN / 中文"}
            </button>

            <a
              href="https://github.com/Loosand/EP133-studio"
              target="_blank"
              rel="noopener noreferrer"
              className="te-key hidden sm:inline-flex items-center gap-1.5 bg-te-ink px-2.5 py-1.5 font-mono text-[11px] font-bold text-paper hover:opacity-90"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-current">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              <span>{copy.nav.github}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto grid max-w-6xl items-start gap-8 px-4 pb-14 pt-8 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:pt-12">
          <div className="space-y-5 lg:col-span-6 lg:pt-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-te-orange/35 bg-te-orange-soft/65 px-3 py-1 font-mono text-[10.5px] font-bold tracking-[0.04em] text-te-ink">
              <SparklesIcon className="size-3 text-te-orange" />
              {copy.hero.badge}
            </span>

            <h1 className="text-3xl font-extrabold leading-[1.12] tracking-[-0.028em] text-te-ink sm:text-4xl lg:text-[43px]">
              <span className="block">{copy.hero.titleTop}</span>
              <span className="mt-1.5 block text-te-orange">{copy.hero.titleAccent}</span>
            </h1>

            <p className="max-w-xl text-[15px] leading-relaxed text-te-ink-2">{copy.hero.subtitle}</p>

            {/* Agent Compatibility Chips with Brand Marks */}
            <div className="flex flex-wrap gap-2">
              {AGENT_CHIPS.map((agent) => (
                <span
                  key={agent.id}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-te-ink/12 bg-paper px-2.5 py-1 font-mono text-[11px] font-semibold text-te-ink shadow-[0_1px_2px_rgba(24,22,20,0.04)]"
                >
                  <AgentMark id={agent.id} />
                  <span>{agent.name}</span>
                </span>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-3">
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

              <div>
                <a
                  href={OFFICIAL_EP133_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-te-ink-2 transition-colors hover:text-te-orange"
                >
                  <span>{copy.hero.heroHardwareLink}</span>
                  <ExternalLinkIcon className="size-3" />
                </a>
              </div>
            </div>

            {/* Clean Architectural 4-Column Spec Strip */}
            <div className="grid grid-cols-2 divide-y divide-te-ink/10 overflow-hidden rounded-lg border border-te-ink/12 bg-paper/95 shadow-te-sm sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              {copy.hero.stats.map((st) => (
                <div key={st.k} className="p-3">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.04em] text-te-orange">{st.k}</div>
                  <div className="mt-1 text-xs font-semibold leading-snug text-te-ink">{st.v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 1:1 Authentic EP-133 K.O. II Simulator */}
          <div className="relative lg:col-span-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-2xl bg-[radial-gradient(circle_at_50%_35%,rgba(241,90,34,0.08),transparent_68%)]"
            />
            <div className="relative">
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
          </div>
        </section>

        {/* Bidirectional Hardware Sync */}
        <section id="sync" className="border-t border-te-ink/10 bg-paper/55 py-14 lg:py-16">
          <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
                {copy.sync.eyebrow}
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-te-ink sm:text-3xl">{copy.sync.title}</h2>
              <p className="text-sm leading-relaxed text-te-ink-2">{copy.sync.desc}</p>
            </div>

            <div className="grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
              {copy.sync.nodes.map((node, idx) => (
                <div key={node.tag} className="contents">
                  <div className="te-panel flex flex-col justify-between p-4 transition-shadow hover:shadow-te">
                    <div className="space-y-2">
                      <span className="inline-block rounded-[4px] bg-te-ink px-2 py-0.5 font-mono text-[9.5px] font-bold text-paper">
                        {node.tag}
                      </span>
                      <h3 className="text-base font-bold text-te-ink">{node.title}</h3>
                      <p className="text-xs leading-relaxed text-te-ink-2">{node.body}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-te-ink/10 pt-3">
                      {node.chips.map((c) => (
                        <code
                          key={c}
                          className="rounded-[4px] border border-te-ink/12 bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-te-ink"
                        >
                          {c}
                        </code>
                      ))}
                    </div>
                  </div>
                  {idx < copy.sync.nodes.length - 1 ? (
                    <div className="hidden md:flex items-center justify-center text-te-orange" aria-hidden="true">
                      <span className="inline-flex size-7 items-center justify-center rounded-full border border-te-ink/15 bg-paper shadow-te-key">
                        <ArrowLeftRightIcon className="size-3.5" />
                      </span>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {copy.sync.highlights.map((h) => (
                <div key={h.title} className="te-panel p-4 transition-shadow hover:shadow-te">
                  <span className="inline-block rounded-[4px] bg-te-orange px-2 py-0.5 font-mono text-[9.5px] font-bold text-te-ink">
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
        <section id="showcase" className="mx-auto max-w-6xl space-y-6 px-4 py-14 sm:px-6 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
                {copy.showcase.eyebrow}
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-te-ink sm:text-3xl">{copy.showcase.title}</h2>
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

        {/* Beginner & Pro Signature Modes + Original Hardware Companion */}
        <section id="modes" className="border-t border-te-ink/10 bg-paper/55 py-14 lg:py-16">
          <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.1em] text-te-orange">
                {copy.modes.eyebrow}
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-te-ink sm:text-3xl">{copy.modes.title}</h2>
              <p className="text-sm text-te-ink-2">{copy.modes.desc}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {copy.modes.cards.map((card) => (
                <div key={card.tag} className="te-panel p-5 transition-shadow hover:shadow-te">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-orange">
                    {card.tag}
                  </span>
                  <h3 className="mt-1.5 text-base font-bold text-te-ink">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-te-ink-2">{card.body}</p>
                </div>
              ))}
            </div>

            {/* Official Teenage Engineering Hardware Companion Callout */}
            <div className="flex flex-col justify-between gap-5 rounded-xl border border-te-ink/15 bg-linear-to-br from-[#231f20] to-[#2e2a28] p-6 text-paper shadow-te md:flex-row md:items-center">
              <div className="max-w-2xl space-y-2">
                <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-te-orange">
                  <span className="inline-block size-2 rounded-full bg-te-orange" />
                  <span>{copy.hardware.eyebrow}</span>
                </div>
                <h3 className="text-lg font-bold tracking-tight text-paper sm:text-xl">{copy.hardware.title}</h3>
                <p className="text-xs leading-relaxed text-paper/78">{copy.hardware.body}</p>
                <p className="font-mono text-[10.5px] text-paper/55">{copy.hardware.note}</p>
              </div>

              <a
                href={OFFICIAL_EP133_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="te-key inline-flex shrink-0 items-center justify-center gap-2 bg-te-orange px-4 py-2.5 font-mono text-xs font-bold text-te-ink hover:brightness-95"
              >
                <span>{copy.hardware.cta}</span>
                <ExternalLinkIcon className="size-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Setup for Any MCP Agent */}
        <section id="setup" className="mx-auto max-w-6xl space-y-4 px-4 py-14 sm:px-6 lg:py-16">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-te-ink sm:text-3xl">{copy.setup.title}</h2>
            <p className="text-sm text-te-ink-2">{copy.setup.desc}</p>
          </div>

          <div>
            <div className="overflow-hidden rounded-[4px] border border-te-ink/14 bg-white">
              <div className="flex flex-wrap items-center gap-5 border-b border-te-ink/10 bg-white px-4">
                {copy.setup.clients.map((cl, idx) => (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => setActiveClient(idx)}
                    className={`-mb-px border-b-2 py-2.5 font-mono text-xs transition-colors cursor-pointer ${
                      activeClient === idx
                        ? "border-te-ink font-semibold text-te-ink"
                        : "border-transparent font-medium text-te-muted hover:text-te-ink"
                    }`}
                  >
                    {cl.label}
                  </button>
                ))}
              </div>

              <div className="flex items-start justify-between gap-4 bg-[#f7f6f2] px-4 py-4 sm:px-5">
                {currentClient.id === "agent-prompt" ? (
                  <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[13.5px] leading-7 text-te-ink select-all">
                    {currentClient.code}
                  </p>
                ) : (
                  <pre className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-te-ink select-all">
                    <code>{currentClient.code}</code>
                  </pre>
                )}

                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  aria-label={copied ? copy.setup.copied : copy.setup.copy}
                  title={copied ? copy.setup.copied : copy.setup.copy}
                  className="mt-0.5 shrink-0 rounded-[4px] p-1.5 text-te-muted transition-colors hover:bg-te-ink/6 hover:text-te-ink cursor-pointer"
                >
                  {copied ? <CheckIcon className="size-4 text-good" /> : <CopyIcon className="size-4" />}
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-start gap-2.5 rounded-[4px] border border-dashed border-te-ink/18 bg-white/80 px-4 py-3 text-xs leading-relaxed text-te-ink-2">
              <InfoIcon className="mt-0.5 size-4 shrink-0 text-te-blue" />
              <span>{currentClient.note}</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-te-ink/12 bg-te-chassis/85 py-7">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 text-xs text-te-ink-2 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <strong className="font-mono text-te-ink">EP-133 STUDIO</strong> — {copy.footer.tagline}
            <p className="mt-1 text-[11px] text-te-muted">{copy.footer.trademark}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 shrink-0 font-mono text-[11px] text-te-ink">
            <Link href="/studio" className="hover:text-te-orange transition-colors">
              /studio
            </Link>
            <span className="text-te-ink/25" aria-hidden="true">·</span>
            <a
              href={OFFICIAL_EP133_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-te-orange transition-colors"
            >
              <span>{copy.footer.officialLink}</span>
              <ExternalLinkIcon className="size-3" />
            </a>
            <span className="text-te-ink/25" aria-hidden="true">·</span>
            <a
              href="https://github.com/Loosand/EP133-studio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-te-ink/30 underline-offset-4 hover:text-te-orange"
            >
              {copy.footer.credits}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
