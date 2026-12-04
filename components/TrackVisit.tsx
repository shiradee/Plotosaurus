"use client";
import { useEffect } from "react";

/** Counts one visit to this page for the owner's usage page. */
export default function TrackVisit({ page }: { page: "home" | "demo" | "plan" | "waitlist" }) {
  useEffect(() => {
    fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page, ref: document.referrer }), keepalive: true }).catch(() => {});
  }, [page]);
  return null;
}
