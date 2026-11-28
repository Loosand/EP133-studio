import type { Metadata } from "next";
import { FullWebStudio } from "@/components/studio/FullWebStudio";

export const metadata: Metadata = {
  title: "Web Studio — Pure Browser Sampler, Game SFX & AI MIDI",
  description:
    "Launch the free zero-install EP-133 Studio web workstation: 1:1 hardware simulator, multi-bar Step Grid, custom WAV drag-and-drop, .WAV & .MID export, Game Dev SFX generator, and Chrome Web MIDI hardware sync.",
  alternates: {
    canonical: "/studio",
  },
  openGraph: {
    url: "/studio",
    title: "EP-133 Studio — Pure Browser Web Workstation",
    description:
      "Free zero-install EP-133 web workstation: 1:1 hardware simulator, multi-bar Step Grid, custom WAV drag-and-drop, .WAV/.MID export, and Chrome Web MIDI sync.",
  },
};

export default function StudioPage() {
  return <FullWebStudio />;
}
