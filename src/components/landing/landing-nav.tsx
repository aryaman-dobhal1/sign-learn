"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Logo } from "../layout/logo";
import { ButtonLink } from "../ui/button";

const LINKS = [
  { href: "#product", label: "Product" },
  { href: "#learn", label: "Learn" },
  { href: "/practice", label: "Practice" },
  { href: "/alphabet", label: "Alphabet" },
  { href: "/progress", label: "Progress" },
];

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <nav
        aria-label="Main"
        className={cn(
          "mx-auto flex h-14 max-w-6xl items-center gap-2 rounded-full pl-4 pr-2 transition-[background-color,border-color,box-shadow] duration-300",
          scrolled || open ? "glass shadow-[0_20px_50px_-25px_rgb(0_0_0/0.9)]" : "border border-transparent",
        )}
      >
        <Link href="/" className="rounded-full" aria-label="SIGN-LEARN home">
          <Logo />
        </Link>
        <ul className="mx-auto hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="rounded-full px-4 py-2 text-sm text-muted transition-colors hover:text-text">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <span className="hidden md:block">
          <ButtonLink href="/dashboard" variant="primary" size="sm">
            Start learning
          </ButtonLink>
        </span>
        <button className="ml-auto grid size-10 place-items-center rounded-full text-muted md:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>
      {open && (
        <div className="glass mx-auto mt-2 max-w-6xl rounded-3xl p-3 md:hidden">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-muted hover:bg-white/5 hover:text-text">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink href="/dashboard" variant="primary" className="mt-2 w-full">
            Start learning
          </ButtonLink>
        </div>
      )}
    </header>
  );
}
