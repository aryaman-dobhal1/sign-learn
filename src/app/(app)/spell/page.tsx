import type { Metadata } from "next";
import { SpellStudio } from "@/components/fingerspelling/spell-studio";

export const metadata: Metadata = { title: "Spell" };

export default function SpellPage() {
  return <SpellStudio />;
}
