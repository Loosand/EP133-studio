import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SITE_URL } from "./robots";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  title: {
    default: "EP-133 Studio — EP-133 K.O. II × Any AI Agent (MCP Studio & 1:1 Simulator)",
    template: "%s · EP-133 Studio",
  },
  description:
    "EP-133 Studio is an open-source EP-133 K.O. II MCP server, 1:1 interactive Teenage Engineering hardware simulator, 46.875 kHz layered sound designer, sample chopper, and bilingual Step Grid workbench for any AI Agent.",
  keywords: [
    "EP-133 Studio",
    "EP-133 K.O. II",
    "Teenage Engineering EP-133",
    "EP-133 MCP",
    "AI Agent music",
    "MCP music studio",
    "EP-133 simulator",
    "EP-133 sound designer",
    "EP Sample Tool alternative",
    "step sequencer MIDI MusicXML",
    "EP-133 中文教程",
  ],
  openGraph: {
    type: "website",
    siteName: "EP-133 Studio",
    url: SITE_URL,
    title: "EP-133 Studio — Make Beats & Sounds on EP-133 K.O. II with Any AI Agent",
    description:
      "Connect Claude Code, Cursor, Antigravity, Codex, or any MCP Agent directly to your EP-133 K.O. II over USB MIDI & Audio, with a 1:1 simulator and beginner lessons.",
    images: [
      {
        url: "/screenshots/overview.png",
        width: 1440,
        height: 900,
        alt: "EP-133 Studio 1:1 EP-133 K.O. II hardware simulator and step sequencer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "EP-133 Studio — EP-133 K.O. II × Any AI Agent",
    description:
      "Open-source MCP studio, 1:1 EP-133 K.O. II hardware simulator, 46.875 kHz sound designer, and interactive beginner tutorials.",
    images: ["/screenshots/overview.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "EP-133 Studio",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "macOS, Linux, Windows",
    license: "https://opensource.org/licenses/MIT",
    url: SITE_URL,
    codeRepository: "https://github.com/Loosand/EP133-studio",
    description:
      "Open-source MCP studio connecting any AI Agent to Teenage Engineering EP-133 K.O. II with 1:1 simulator, bidirectional MIDI/USB-C audio sync, and 46.875 kHz sound design.",
  };

  return (
    <html lang="zh-CN" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {children}
      </body>
    </html>
  );
}
