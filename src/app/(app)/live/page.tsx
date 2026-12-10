import type { Metadata } from "next";
import { LiveStudio } from "@/components/recognition/live-studio";

export const metadata: Metadata = { title: "Live recognition" };

export default function LivePage() {
  return <LiveStudio />;
}
