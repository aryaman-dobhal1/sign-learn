import type { Metadata } from "next";
import { Dashboard } from "@/components/progress/dashboard";

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return <Dashboard />;
}
