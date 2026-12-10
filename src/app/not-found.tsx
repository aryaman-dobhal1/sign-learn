import { Logo } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <Logo className="justify-center" />
        <h1 className="mt-10 font-display text-4xl font-medium tracking-tight">This page doesn&apos;t exist.</h1>
        <p className="mt-3 text-muted">The link may be mistyped, or the page has moved.</p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink href="/" variant="primary">
            Go to the home page
          </ButtonLink>
          <ButtonLink href="/alphabet">Browse the alphabet</ButtonLink>
        </div>
      </div>
    </main>
  );
}
