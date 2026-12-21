import type { Metadata } from "next";
import Prompts, { type Card } from "@/components/prompts/Prompts";
import { DIRECTIONS } from "@/engine/directions";
import { LAYOUTS } from "@/engine/layouts";
import { PROMPTS, PROMPT_CATEGORIES, TEMPLATES } from "@/lib/prompt-templates";

export const metadata: Metadata = {
  title: "Prompts and templates",
  description: "Write a few lines and get a complete, motion-rich website prompt. Or start from fifty original prompts, each one also a ready-made template you can edit and download.",
};

// /prompts: the prompt writer, then the library of fifty prompts and the template made from each.
// Only what the cards show goes to the browser; a prompt's text loads from /prompts/<file> on open.
export default function Page() {
  const cards: Card[] = PROMPTS.map((p) => {
    const tpl = TEMPLATES[p.id];
    const d = DIRECTIONS[tpl.direction];
    return {
      id: p.id,
      folder: p.folder,
      file: p.file,
      title: p.title,
      brand: p.brand,
      type: p.type,
      tags: p.tags,
      mood: p.mood,
      words: p.words,
      headline: tpl.hero.title,
      eyebrow: tpl.hero.eyebrow,
      look: d.name,
      layout: LAYOUTS[tpl.layout].name,
      colors: { bg: d.colors.bg, ink: d.colors.ink, muted: d.colors.muted, glow: d.glow, accent: tpl.accent ?? d.colors.accents[0] },
    };
  });
  return <Prompts cards={cards} categories={PROMPT_CATEGORIES} />;
}
