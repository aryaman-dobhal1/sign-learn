"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { HandScene } from "@/components/hand-visualization/hand-scene";
import { useReferences } from "@/components/hand-visualization/references";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const WORD = "HELLO";
const STEP = 1500;

/**
 * The hero: a 3D hand fingerspelling HELLO. Each pose is the landmark data of
 * a real training photo for that letter (not hand-animated).
 */
export function HeroHand() {
  const { data } = useReferences();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setI((n) => (n + 1) % (WORD.length + 1)), STEP);
    return () => clearInterval(t);
  }, [reduced]);

  // Step WORD.length is a pause on the finished word, holding the last letter.
  const letter = WORD[Math.min(i, WORD.length - 1)];
  const pose = data?.references[letter]?.world ?? null;
  const typed = reduced ? WORD : WORD.slice(0, Math.min(i + 1, WORD.length));

  return (
    <div className="relative aspect-square w-full">
      <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(closest-side,rgb(124_92_255/0.28),rgb(63_224_240/0.06)_60%,transparent)] blur-2xl" aria-hidden="true" />
      {/* The letter being signed, as a vast outline behind the hand. */}
      <AnimatePresence initial={false}>
        <motion.span
          key={`ghost-${letter}`}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.06 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 grid select-none place-items-center font-display text-[min(68vw,30rem)] font-medium leading-none text-transparent lg:text-[min(34vw,30rem)]"
          style={{ WebkitTextStroke: "1px rgb(169 216 255 / 0.13)" }}
          aria-hidden="true"
        >
          {letter}
        </motion.span>
      </AnimatePresence>
      <HandScene pose={pose} ambient pulseKey={i === 3 ? 1 + i : 0} className="absolute inset-0" label={`A 3D hand fingerspelling ${WORD}, built from real hand landmark data`} />
      <div className="absolute inset-x-0 bottom-[4%] flex flex-col items-center gap-3" aria-hidden="true">
        <div className="flex gap-1.5">
          {WORD.split("").map((ch, n) => {
            const on = n < typed.length;
            const now = !reduced && n === Math.min(i, WORD.length - 1) && i < WORD.length;
            return (
              <span
                key={n}
                className={`grid h-12 w-10 place-items-center rounded-xl border font-display text-xl transition-colors duration-300 ${now ? "border-cyan/70 bg-cyan/10 text-ice shadow-[var(--glow-cyan)]" : on ? "border-line-strong text-text" : "border-line text-faint/40"}`}
              >
                <AnimatePresence mode="popLayout">
                  {on && (
                    <motion.span key={`${ch}-${n}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                      {ch}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            );
          })}
        </div>
        <p className="text-xs text-faint">Real landmark data from the training set</p>
      </div>
    </div>
  );
}
