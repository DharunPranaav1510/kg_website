export default function Loading() {
  return (
    <div
      className="flex min-h-[40vh] items-center justify-center bg-background px-4 py-24"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="h-10 w-10 animate-pulse rounded-full border-2 border-warm-gray border-t-accent" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
