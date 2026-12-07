"use client";
import { useEffect, useState } from "react";

type Device = "ios" | "android" | "desktop";
interface InstallPrompt extends Event { prompt: () => Promise<void> }

/** Helps people keep Plotosaurus on their phone: add to home screen, and save Plottie as a contact. */
export default function KeepHandy({ plottiePhone }: { plottiePhone?: string }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [installed, setInstalled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [iosBrowser, setIosBrowser] = useState("Safari");
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent;
    setDevice(/iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : "desktop");
    setIosBrowser(/CriOS/.test(ua) ? "Chrome" : /FxiOS/.test(ua) ? "Firefox" : /EdgiOS/.test(ua) ? "Edge" : "Safari");
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setHidden(localStorage.getItem("plt_keep_handy_hidden") === "1");
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!device || hidden) return null;
  const showHome = !installed;
  if (!showHome && !plottiePhone) return null;
  const hide = () => { localStorage.setItem("plt_keep_handy_hidden", "1"); setHidden(true); };

  return (
    <section className="card stack-sm" aria-labelledby="keep-handy">
      <h2 id="keep-handy" style={{ fontSize: 18 }}>Keep Plotosaurus handy</h2>
      {showHome && device === "ios" && (
        <div className="stack-sm">
          <p><b>Add it to your home screen</b></p>
          <ol className="small" style={{ margin: 0, paddingLeft: 20 }}>
            <li>{iosBrowser === "Safari"
              ? "Tap the Share button (the square with an arrow) at the bottom of Safari."
              : `In ${iosBrowser}, tap the Share button (the square with an arrow) in the address bar.`}</li>
            <li>Tap <b>Add to Home Screen</b>, then <b>Add</b>. If you don&apos;t see it, scroll down the list.</li>
          </ol>
        </div>
      )}
      {showHome && device === "android" && (
        prompt
          ? <button type="button" className="btn" onClick={async () => { await prompt.prompt(); setPrompt(null); }}>Add to home screen</button>
          : <p className="small"><b>Add it to your home screen:</b> open your browser&apos;s menu (⋮), then tap <b>Add to Home screen</b>.</p>
      )}
      {showHome && device === "desktop" && (
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/qr-plotosaurus.svg" alt="QR code for plotosaur.us" width={112} height={112} style={{ width: 112, height: 112, flex: "none", aspectRatio: "1 / 1" }} />
          <p className="small">Scan with your phone&apos;s camera to open Plotosaurus there, then add it to your home screen.</p>
        </div>
      )}
      {plottiePhone && (
        <div className="stack-sm" style={showHome ? { borderTop: "1px solid var(--line)", paddingTop: 12 } : undefined}>
          <p><b>Save Plottie as a contact</b></p>
          <p className="small muted">Then you can call her anytime to plan a date. The contact includes her photo.</p>
          <a className="btn secondary" href="/plottie.vcf">Add Plottie to contacts</a>
        </div>
      )}
      <button type="button" className="btn link small" style={{ alignSelf: "flex-start", padding: 0 }} onClick={hide}>Don&apos;t show this again</button>
    </section>
  );
}
