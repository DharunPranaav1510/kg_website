"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error:", error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-24">
      <div className="mx-auto max-w-md text-center">
        <p className="font-display text-6xl font-bold leading-none text-warm-gray">Oops</p>
        <div className="mx-auto mb-6 mt-4 h-px w-12 bg-accent" />
        <h1 className="mb-3 font-display text-2xl text-primary-text">Something went wrong</h1>
        <p className="mb-8 text-base leading-relaxed text-secondary-text">
          Please try again. If it keeps happening, call the shop and we will help you place the order.
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-8 text-sm font-semibold text-white transition-colors hover:bg-accent-light"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-warm-gray bg-white px-8 text-sm font-semibold text-primary-text transition-colors hover:border-accent/40"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
