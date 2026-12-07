"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Georgia, serif", background: "#FAF8F5", color: "#111" }}>
        <main
          style={{
            minHeight: "100dvh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "2rem",
            textAlign: "center",
          }}
        >
          <div style={{ maxWidth: 28 * 16 }}>
            <h1 style={{ fontSize: "1.75rem", marginBottom: "0.75rem" }}>Something went wrong</h1>
            <p style={{ color: "#5A5A5A", lineHeight: 1.5, marginBottom: "1.5rem" }}>
              The page could not load. Please try again, or call the shop if you need to place an order.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: 48,
                padding: "0 1.75rem",
                borderRadius: 9999,
                border: "none",
                background: "#8B1E1E",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
