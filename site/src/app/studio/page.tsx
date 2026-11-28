import type { Metadata } from "next";
import { FullWebStudio } from "@/components/studio/FullWebStudio";

export const metadata: Metadata = {
  title: "Web Studio — Pure Browser Sampler, Game SFX & AI MIDI",
  description:
    "Launch the free zero-install EP-133 Studio web workstation: 1:1 hardware simulator, multi-bar Step Grid, custom WAV drag-and-drop, .WAV & .MID export, Game Dev SFX generator, and Chrome Web MIDI hardware sync.",
};

export default function StudioPage() {
  return <FullWebStudio />;
}
