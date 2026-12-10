import type { Metadata } from "next";
import { PracticeStudio } from "@/components/practice/practice-studio";

export const metadata: Metadata = { title: "Practice" };

export default function PracticePage() {
  return <PracticeStudio />;
}
