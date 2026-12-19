"use client";

import { useEffect } from "react";

/**
 * Lets Admin -> CMS show edits on the real page while they are being typed.
 * It does nothing for visitors: it only wakes up inside the CMS preview frame (named "kg-cms-preview")
 * and only listens to the admin page that is hosting it on this same site.
 * Elements opt in with data-cms="path" (text) or data-cms-section="name" (scroll target).
 */
export default function CmsPreviewBridge() {
  useEffect(() => {
    if (window.parent === window || window.name !== "kg-cms-preview") return;

    const setText = (el: Element, text: string) => {
      el.replaceChildren();
      text.split("\n").forEach((line, i) => {
        if (i > 0) el.appendChild(document.createElement("br"));
        el.appendChild(document.createTextNode(line));
      });
    };

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const d = e.data as { type?: string; values?: Record<string, unknown>; section?: string; hero?: number } | null;
      if (!d || typeof d !== "object") return;
      if (d.type === "kg-cms-set" && d.values) {
        for (const [path, v] of Object.entries(d.values)) {
          if (typeof v !== "string") continue;
          document.querySelectorAll(`[data-cms="${CSS.escape(path)}"]`).forEach((el) => setText(el, v));
          if (v) {
            document.querySelectorAll(`[data-cms-img="${CSS.escape(path)}"]`).forEach((el) => {
              const img = el as HTMLImageElement;
              if (img.getAttribute("src") === v) return;
              img.removeAttribute("srcset");
              img.src = v;
            });
          }
        }
      } else if (d.type === "kg-cms-notice") {
        window.dispatchEvent(new CustomEvent("kg-cms-notice", { detail: (d as { notice?: unknown }).notice }));
      } else if (d.type === "kg-cms-section") {
        if (typeof d.hero === "number") window.dispatchEvent(new CustomEvent("kg-cms-hero", { detail: d.hero }));
        const el = typeof d.section === "string" ? document.querySelector(`[data-cms-section="${CSS.escape(d.section)}"]`) : null;
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else if (d.section === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "kg-cms-ready", path: window.location.pathname }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
