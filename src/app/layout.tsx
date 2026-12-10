import type { Metadata, Viewport } from "next";
import { Geist, Unbounded } from "next/font/google";
import { Toaster } from "sonner";
import { MotionPreference } from "@/components/layout/motion-preference";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin"], weight: ["300", "400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "SIGN-LEARN: learn the ASL alphabet with your camera", template: "%s · SIGN-LEARN" },
  description:
    "Learn and practise the American Sign Language fingerspelling alphabet. Your hand is recognised live in your browser; the camera never leaves your device.",
  applicationName: "SIGN-LEARN",
};

export const viewport: Viewport = {
  themeColor: "#05060b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${unbounded.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <MotionPreference />
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          mobileOffset={{ bottom: 96 }}
          toastOptions={{
            style: { background: "var(--ink-2)", border: "1px solid var(--line-strong)", color: "var(--text)", fontFamily: "var(--font-sans)" },
          }}
        />
      </body>
    </html>
  );
}
