"use client";

import { BarChart3, BookOpenText, Hand, LayoutGrid, PenLine, Settings, Target } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { Logo } from "../layout/logo";

export const APP_LINKS = [
  { href: "/dashboard", label: "Home", icon: LayoutGrid },
  { href: "/live", label: "Live", icon: Hand },
  { href: "/spell", label: "Spell", icon: PenLine },
  { href: "/practice", label: "Practice", icon: Target },
  { href: "/alphabet", label: "Alphabet", icon: BookOpenText },
  { href: "/progress", label: "Progress", icon: BarChart3 },
] as const;

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Top bar on wide screens; a thumb-reachable tab bar on phones. */
export function AppNav() {
  const path = usePathname();
  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
        <nav aria-label="Main" className="glass mx-auto flex h-14 max-w-[1400px] items-center gap-2 rounded-full pl-4 pr-2">
          <Link href="/" className="mr-2 rounded-full" aria-label="SIGN-LEARN home">
            <Logo />
          </Link>
          <ul className="mx-auto hidden items-center gap-1 md:flex">
            {APP_LINKS.map(({ href, label }) => {
              const active = isActive(path, href);
              return (
                <li key={href} className="relative">
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn("relative z-10 block rounded-full px-4 py-2 text-sm transition-colors", active ? "text-text" : "text-muted hover:text-text")}
                  >
                    {label}
                  </Link>
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-full border border-line-strong bg-white/[0.06]"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          <Link
            href="/settings"
            aria-current={isActive(path, "/settings") ? "page" : undefined}
            className={cn("ml-auto grid size-10 place-items-center rounded-full transition-colors md:ml-0", isActive(path, "/settings") ? "bg-white/[0.08] text-text" : "text-muted hover:text-text")}
            aria-label="Settings"
            title="Settings"
          >
            <Settings size={18} />
          </Link>
        </nav>
      </header>

      <nav aria-label="Main" className="glass fixed inset-x-3 bottom-3 z-40 rounded-2xl pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid grid-cols-6">
          {APP_LINKS.map(({ href, label, icon: Icon }) => {
            const active = isActive(path, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex flex-col items-center gap-1 py-2.5 text-[0.68rem] transition-colors", active ? "text-cyan" : "text-muted")}
                >
                  <Icon size={19} strokeWidth={active ? 2.2 : 1.7} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
