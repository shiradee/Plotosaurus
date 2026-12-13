// Sends email through Resend when RESEND_API_KEY is set. Otherwise logs it (local dev).
import "server-only";

// Tolerate stray spaces or quotes from pasting the key into the dashboard.
const resendKey = () => (process.env.RESEND_API_KEY ?? "").trim().replace(/^["']|["']$/g, "");
export const emailReady = () => !!resendKey();

export async function sendEmail(msg: { to: string; subject: string; text: string; html: string; attachments?: { filename: string; content: string; content_type?: string }[] }): Promise<boolean> {
  if (!resendKey()) {
    console.log(`[email not sent: no RESEND_API_KEY] to=${msg.to} subject=${msg.subject}\n${msg.text}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Plotosaurus <hello@plotosaur.us>", to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html, ...(msg.attachments ? { attachments: msg.attachments } : {}) }),
  });
  if (!res.ok) console.error("Resend error", res.status, await res.text().catch(() => ""));
  return res.ok;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A plain email with one button. */
export function simpleEmail(opts: { heading: string; body: string; button: string; url: string; footer?: string }) {
  const text = `${opts.heading}\n\n${opts.body}\n\n${opts.button}: ${opts.url}\n\n${opts.footer ?? ""}`.trim();
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#173f47;max-width:480px;margin:0 auto;padding:24px">
<p style="font-family:Unbounded,Arial,sans-serif;font-weight:700;font-size:18px;margin:0 0 20px">plotosaurus<span style="color:#1f7a80">.</span></p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(opts.heading)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${esc(opts.body)}</p>
<p style="margin:0 0 20px"><a href="${esc(opts.url)}" style="display:inline-block;background:#1f7a80;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:99px">${esc(opts.button)}</a></p>
${opts.footer ? `<p style="font-size:13px;color:#4a6b6f;margin:0">${esc(opts.footer)}</p>` : ""}
</div>`;
  return { text, html };
}

/** The email Plottie sends after a call: each option's schedule, plus a button to the plans. */
export function plansEmail(opts: {
  plannerName: string;
  partnerName: string;
  url: string;
  plans: { title: string; day: string; when: string; total: string; stops: { time: string; name: string; area: string; travel?: string; cost: string }[] }[];
}) {
  const heading = `Your date options with ${opts.partnerName}`;
  const intro = `Hi ${opts.plannerName}, here are the ${opts.plans.length} plans Plottie made on your call. Open them to pick one and get booking links.`;
  const text = [
    heading, "", intro, "",
    ...opts.plans.flatMap((p, i) => [
      `Option ${i + 1}: ${p.title}`, `${p.day}, ${p.when}. About ${p.total}.`,
      ...p.stops.map((s) => `  ${s.time}  ${s.name}, ${s.area}${s.travel ? ` (${s.travel})` : ""}  ${s.cost}`), "",
    ]),
    `See your plans: ${opts.url}`, "",
    "You got this email because your phone number is linked to your Plotosaurus account. You can remove it under My dates.",
  ].join("\n");
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#173f47;max-width:520px;margin:0 auto;padding:24px">
<p style="font-family:Unbounded,Arial,sans-serif;font-weight:700;font-size:18px;margin:0 0 20px">plotosaurus<span style="color:#1f7a80">.</span></p>
<h1 style="font-size:20px;margin:0 0 12px">${esc(heading)}</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${esc(intro)}</p>
${opts.plans.map((p, i) => `<div style="border:1px solid #d6e4e2;border-radius:12px;padding:16px;margin:0 0 16px">
<p style="font-size:13px;color:#4a6b6f;margin:0 0 4px">Option ${i + 1}</p>
<h2 style="font-size:17px;margin:0 0 4px">${esc(p.title)}</h2>
<p style="font-size:14px;margin:0 0 12px">${esc(p.day)}, ${esc(p.when)} · about ${esc(p.total)}</p>
<table style="font-size:14px;line-height:1.4;border-collapse:collapse;width:100%">${p.stops.map((s) => `<tr><td style="padding:4px 12px 4px 0;white-space:nowrap;vertical-align:top;color:#4a6b6f">${esc(s.time)}</td><td style="padding:4px 0;vertical-align:top"><b>${esc(s.name)}</b>, ${esc(s.area)}${s.travel ? `<br><span style="color:#4a6b6f">${esc(s.travel)}</span>` : ""}</td><td style="padding:4px 0 4px 12px;white-space:nowrap;vertical-align:top">${esc(s.cost)}</td></tr>`).join("")}</table>
</div>`).join("\n")}
<p style="margin:8px 0 20px"><a href="${esc(opts.url)}" style="display:inline-block;background:#1f7a80;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:99px">See your plans</a></p>
<p style="font-size:13px;color:#4a6b6f;margin:0">You got this email because your phone number is linked to your Plotosaurus account. You can remove it under My dates.</p>
</div>`;
  return { heading, text, html };
}
