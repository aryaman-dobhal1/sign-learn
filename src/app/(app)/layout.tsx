import { AppNav } from "@/components/navigation/app-nav";
import { AppMotionConfig } from "@/components/layout/motion-preference";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppMotionConfig>
      <div className="relative min-h-dvh pb-24 md:pb-10">
        {/* One quiet light source behind the whole app. */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[60vh] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(124_92_255/0.13),transparent_70%)]" />
        <AppNav />
        <main id="main" className="mx-auto w-full max-w-[1400px] px-4 pt-6 sm:px-6 lg:pt-10">
          {children}
        </main>
      </div>
    </AppMotionConfig>
  );
}
