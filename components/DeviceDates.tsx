"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { deviceDates, type DeviceDate } from "@/lib/device";

/** Dates remembered in this browser that aren't already in the list above. */
export default function DeviceDates({ exclude, heading }: { exclude: string[]; heading: string }) {
  const [dates, setDates] = useState<DeviceDate[] | null>(null);
  const [status, setStatus] = useState<Record<string, string>>({});
  useEffect(() => {
    const list = deviceDates().filter((d) => !exclude.includes(d.token));
    setDates(list);
    if (!list.length) return;
    // Until this loads, or if it fails, each date shows when it was started.
    fetch("/api/dates/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tokens: list.map((d) => d.token) }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setStatus(data.status))
      .catch(() => {});
  }, [exclude]);
  if (!dates?.length) return null;
  return (
    <section className="stack-sm">
      <h2>{heading}</h2>
      <div className="choices">
        {dates.map((d) => (
          <Link key={d.token} href={`/p/${d.token}`} className="choice" style={{ textDecoration: "none" }}>
            <span><b>Date with {d.partnerName}</b><span>{status[d.token] ?? `Started ${new Date(d.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}</span></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
