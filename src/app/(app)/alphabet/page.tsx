import type { Metadata } from "next";
import { AlphabetGrid } from "@/components/alphabet/alphabet-grid";

export const metadata: Metadata = { title: "Alphabet" };

export default function AlphabetPage() {
  return <AlphabetGrid />;
}
