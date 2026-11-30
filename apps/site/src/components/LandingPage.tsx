"use client";

import { ArrowLeftRightIcon, ArrowRightIcon, CheckIcon, CopyIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { HeroEp133Demo } from "@/components/HeroEp133Demo";
import { BrandWordmark } from "@ep133/ui/brand-logo";
import { type Locale, OFFICIAL_EP133_URL, SITE_COPY, type StudioViewId } from "@/lib/content";
import { useDemoSequencer } from "@/lib/use-demo-sequencer";

const EXPORT_STEPS = [true, false, false, false, true, false, true, false, true, false, false, false, true, false, false, true] as const;

function CapabilityVisual({ id }: { id: "hardware" | "export" | "agent" }) {
  if (id === "hardware") {
    return (
      <div className="flex h-44 items-center justify-center border-b border-black/[0.06] bg-[#f5f5f4] px-6">
        <div className="flex w-full max-w-[270px] items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-black/[0.08] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <span className="size-2 rounded-full bg-[#f05a24]" />
            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#111111]">WEB</span>
          </div>

          <div className="flex flex-1 flex-col items-center gap-1">
            <span className="font-mono text-[9px] font-medium uppercase tracking-[0.12em] text-neutral-400">
              USB-C · MIDI
            </span>
            <div className="flex w-full items-center gap-1.5">
              <div className="h-px flex-1 bg-black/15" />
              <ArrowLeftRightIcon className="size-3.5 shrink-0 text-neutral-400" />
              <div className="h-px flex-1 bg-black/15" />
            </div>
            <span className="font-mono text-[9px] tracking-[0.08em] text-neutral-400">SYSEX</span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-black/[0.08] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <span className="size-2 rounded-full bg-[#5394b5]" />
            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#111111]">EP-133</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === "export") {
    return (
      <div className="flex h-44 flex-col items-center justify-center gap-4 border-b border-black/[0.06] bg-[#f5f5f4] px-6">
        <div className="grid w-full max-w-[260px] grid-cols-16 gap-1">
          {EXPORT_STEPS.map((active, index) => (
            <span
              key={index}
              className={`h-6 rounded-[2px] ${
                index === 0 ? "bg-[#f05a24]" : active ? "bg-[#111111]" : "bg-black/[0.08]"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] font-medium text-neutral-600">
          <span className="rounded border border-black/[0.1] bg-white px-2 py-0.5">.WAV</span>
          <span className="rounded border border-black/[0.1] bg-white px-2 py-0.5">.MID</span>
          <span className="rounded border border-black/[0.1] bg-white px-2 py-0.5">46.875 kHz</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-44 items-center justify-center border-b border-black/[0.06] bg-[#141416] px-6">
      <div className="w-full max-w-[270px] space-y-2.5 font-mono text-[11px] leading-relaxed">
        <div className="text-neutral-400">@bpm 92 @swing 58</div>
        <div className="text-white">
          kick <span className="text-[#f05a24]">x</span> . . . <span className="text-[#f05a24]">x</span> . . .{" "}
          <span className="text-[#f05a24]">x</span> . . . <span className="text-[#f05a24]">x</span> . . .
        </div>
        <div className="flex items-center gap-2 pt-1 text-[10.5px] text-neutral-400">
          <span className="size-1.5 rounded-full bg-[#3fa96b]" />
          <span>synced · 35 MCP tools</span>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const [locale, setLocale] = useState<Locale>("zh-CN");
  const [activeViewId, setActiveViewId] = useState<StudioViewId>("beat");
  const [highlightedPad, setHighlightedPad] = useState<string | null>(null);
  const [activeClientId, setActiveClientId] = useState<string>("codex");
  const [copied, setCopied] = useState(false);

  const seq = useDemoSequencer();
  const copy = SITE_COPY[locale];

  const activeTabIndex = Math.max(
    0,
    copy.showcase.tabs.findIndex((t) => t.id === activeViewId),
  );
  const activeTab = copy.showcase.tabs[activeTabIndex] ?? copy.showcase.tabs[0];
  const currentClient = copy.setup.clients.find((c) => c.id === activeClientId) ?? copy.setup.clients[0];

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
    <div className="min-h-dvh flex flex-col bg-white text-[#111111]">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            onClick={(e) => {
              if (typeof window !== "undefined" && window.location.pathname === "/") {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="flex items-center no-underline transition-opacity hover:opacity-75"
          >
            <BrandWordmark height={18} />
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-neutral-500 md:flex">
            <a href="#studio-views" className="transition-colors hover:text-[#111111]">
              {copy.nav.studio}
            </a>
            <a href="#capabilities" className="transition-colors hover:text-[#111111]">
              {copy.nav.capabilities}
            </a>
            <a href="#setup" className="transition-colors hover:text-[#111111]">
              {copy.nav.mcp}
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLocale((l) => (l === "zh-CN" ? "en" : "zh-CN"))}
              aria-label="Toggle language"
              className="rounded-full px-2.5 py-1 font-mono text-[12px] font-medium text-neutral-500 transition-colors hover:bg-black/[0.04] hover:text-[#111111]"
            >
              {locale === "zh-CN" ? "EN" : "中文"}
            </button>

            <a
              href="https://github.com/Loosand/EP133-studio"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden text-[13px] font-medium text-neutral-500 transition-colors hover:text-[#111111] sm:inline-block"
            >
              {copy.nav.github}
            </a>

            <Link
              href="/studio"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-medium text-white transition-colors hover:bg-neutral-800"
            >
              <span>{copy.nav.launch}</span>
              <ArrowRightIcon className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Section 1 · Pure-White Hero + Playable EP-133 Stage */}
        <section className="bg-white px-5 pb-20 pt-14 sm:px-8 sm:pb-28 sm:pt-20">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#111111] sm:text-[50px]">
              {copy.hero.title}
            </h1>
            <p className="mt-4 text-[16px] leading-relaxed text-neutral-500 sm:text-[17px]">{copy.hero.subtitle}</p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/studio"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111111] px-6 text-[14px] font-medium text-white transition-colors hover:bg-neutral-800"
              >
                <span>{copy.hero.ctaPrimary}</span>
                <ArrowRightIcon className="size-4" />
              </Link>
              <a
                href="#setup"
                className="inline-flex h-10 items-center rounded-full border border-black/[0.12] bg-white px-6 text-[14px] font-medium text-[#111111] transition-colors hover:border-black/25 hover:bg-neutral-50"
              >
                {copy.hero.ctaSecondary}
              </a>
            </div>
          </div>

          <div className="mx-auto mt-12 max-w-5xl rounded-2xl border border-black/[0.06] bg-[#f5f5f4] px-4 py-10 sm:mt-14 sm:px-10 sm:py-14">
            <HeroEp133Demo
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
              onSelectPreset={(id) => seq.selectPreset(id, true)}
              onRecordPadHit={seq.recordPadHit}
              onNavigateWorkbenchTab={(tab) => setActiveViewId(tab)}
            />
          </div>
        </section>

        {/* Section 2 · Clean 4-View Studio Showcase */}
        <section id="studio-views" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold tracking-[-0.03em] text-[#111111] sm:text-[32px]">
                  {copy.showcase.title}
                </h2>
                <p className="mt-2.5 text-[15px] leading-relaxed text-neutral-500">{copy.showcase.subtitle}</p>
              </div>
              <Link
                href="/studio"
                className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-medium text-[#111111] transition-opacity hover:opacity-70"
              >
                <span>{copy.showcase.cta}</span>
                <ArrowRightIcon className="size-4" />
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2" role="tablist" aria-label={copy.showcase.title}>
              {copy.showcase.tabs.map((tab) => {
                const isActive = tab.id === activeTab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveViewId(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? "bg-[#f5f5f4] text-[#111111]"
                        : "text-neutral-500 hover:bg-black/[0.03] hover:text-[#111111]"
                    }`}
                  >
                    {isActive ? <span className="size-1.5 rounded-full bg-[#f05a24]" aria-hidden="true" /> : null}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 overflow-hidden rounded-2xl border border-black/[0.08] bg-[#1b1b1d] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.22)]">
              <img src={activeTab.src} alt={activeTab.alt} className="block h-auto w-full" />
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-sm text-neutral-500">{activeTab.caption}</p>
              <span className="shrink-0 font-mono text-xs text-neutral-400">
                {String(activeTabIndex + 1).padStart(2, "0")} / {String(copy.showcase.tabs.length).padStart(2, "0")}
              </span>
            </div>
          </div>
        </section>

        {/* Section 3 · 3 Pragmatic Capabilities */}
        <section id="capabilities" className="border-t border-black/[0.06] bg-[#fafafa] px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-[#111111] sm:text-[32px]">
              {copy.capabilities.title}
            </h2>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {copy.capabilities.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-black/[0.07] bg-white"
                >
                  <CapabilityVisual id={item.id} />
                  <div className="p-6">
                    <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#111111]">{item.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-neutral-500">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4 · 1-Line AI Agent Setup */}
        <section id="setup" className="border-t border-black/[0.06] bg-white px-5 py-20 sm:px-8 sm:py-28">
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <h2 className="text-2xl font-semibold tracking-[-0.03em] text-[#111111] sm:text-[32px]">
                {copy.setup.title}
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-neutral-500">{copy.setup.subtitle}</p>
            </div>

            <div className="mt-8 overflow-hidden rounded-xl border border-black/[0.08] bg-[#f7f7f6]">
              <div className="flex items-center justify-between gap-3 border-b border-black/[0.07] bg-white px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={copy.setup.title}>
                  {copy.setup.clients.map((client) => {
                    const isActive = client.id === currentClient.id;
                    return (
                      <button
                        key={client.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => {
                          setActiveClientId(client.id);
                          setCopied(false);
                        }}
                        className={`rounded-md px-2.5 py-1 font-mono text-[12px] font-medium transition-colors ${
                          isActive
                            ? "bg-[#111111] text-white"
                            : "text-neutral-500 hover:bg-black/[0.04] hover:text-[#111111]"
                        }`}
                      >
                        {client.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  aria-label={copied ? copy.setup.copied : copy.setup.copy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-black/[0.08] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-neutral-600 transition-colors hover:border-black/20 hover:text-[#111111]"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="size-3.5 text-[#3fa96b]" />
                      <span>{copy.setup.copied}</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      <span>{copy.setup.copy}</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="overflow-x-auto px-5 py-4 font-mono text-[13px] leading-6 text-[#111111] select-all">
                <code>{currentClient.code}</code>
              </pre>
            </div>
          </div>
        </section>
      </main>

      {/* Section 5 · Minimal Footer */}
      <footer className="border-t border-black/[0.06] bg-white px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <BrandWordmark height={15} />
            <span className="text-[12px] text-neutral-400">{copy.footer.note}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[13px] text-neutral-500">
            <Link href="/studio" className="transition-colors hover:text-[#111111]">
              {copy.footer.studioLink}
            </Link>
            <a
              href="https://github.com/Loosand/EP133-studio"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[#111111]"
            >
              {copy.footer.githubLink}
            </a>
            <a
              href={OFFICIAL_EP133_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-[#f05a24]"
            >
              <span>{copy.footer.officialLink}</span>
              <ExternalLinkIcon className="size-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
