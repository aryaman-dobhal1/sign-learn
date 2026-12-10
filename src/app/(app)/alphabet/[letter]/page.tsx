import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LetterDetail } from "@/components/alphabet/letter-detail";
import { SIGNS, signFromSlug, signSlug } from "@/features/model-inference/labels";

export function generateStaticParams() {
  return SIGNS.map((s) => ({ letter: signSlug(s.id) }));
}

export async function generateMetadata({ params }: PageProps<"/alphabet/[letter]">): Promise<Metadata> {
  const sign = signFromSlug((await params).letter);
  if (!sign) return { title: "Not found" };
  return { title: sign.kind === "letter" ? `Letter ${sign.name}` : `${sign.name} gesture`, description: sign.shape };
}

async function Letter({ params }: { params: PageProps<"/alphabet/[letter]">["params"] }) {
  const sign = signFromSlug((await params).letter);
  if (!sign) notFound();
  return <LetterDetail id={sign.id} />;
}

export default function LetterPage({ params }: PageProps<"/alphabet/[letter]">) {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-3xl bg-ink-1/60" aria-label="Loading" />}>
      <Letter params={params} />
    </Suspense>
  );
}
