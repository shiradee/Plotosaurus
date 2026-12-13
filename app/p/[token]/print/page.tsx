import Link from "next/link";
import { notFound } from "next/navigation";
import { findByToken } from "@/lib/store";
import { formatDay, OUTFITS } from "@/lib/options";
import { planWithBookings, prettyPhone, statusLine } from "@/lib/booking-shared";
import { PrintButton } from "@/components/PlanActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Print your date · Plotosaurus", robots: { index: false } };

/** The chosen plan on one printed page: times, places, bookings, backups and prompts. */
export default async function PrintDate({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rec = await findByToken(token, "planner");
  const original = rec?.chosen ? rec.rounds[rec.chosen.round]?.plans[rec.chosen.index] : undefined;
  if (!rec || !original) notFound();
  const plan = planWithBookings(original, rec.bookings, rec.tickets);
  const outfit = OUTFITS.find((o) => o.value === rec.planner.outfit)?.label;
  const bookingFor = (i: number) => (rec.bookings ?? []).filter((b) => b.stop === i).at(-1);

  return (
    <main className="print-sheet">
      <div className="print-bar no-print">
        <Link className="btn secondary" href={`/p/${token}`}>Back</Link>
        <PrintButton />
      </div>
      <h1>{plan.title}</h1>
      <p className="meta">
        {formatDay(plan.date)} · {plan.startTime}–{plan.endTime} · with {rec.setup.partnerName} · {plan.totalEstimate}
        {outfit ? ` · Dress: ${outfit}` : ""}
      </p>
      <table>
        <tbody>
          {plan.stops.map((s, i) => {
            const b = bookingFor(i);
            const phone = b?.phone ? prettyPhone(b.phone) : s.phone;
            return (
              <tr key={i}>
                <td className="t">{s.time}</td>
                <td>
                  <b>{s.name}</b> · {s.area}{s.costEstimate ? ` · ${s.costEstimate}` : ""}
                  {s.travelFromPrevious && i > 0 && <span className="sub"> · {s.travelFromPrevious}</span>}
                  {s.description && <div className="sub">{s.description}</div>}
                  <div className="sub">
                    {[s.mapsQuery !== s.name ? s.mapsQuery : "", phone].filter(Boolean).join(" · ")}
                  </div>
                  {b && <div className="sub"><b>Reservation:</b> {statusLine(b)}</div>}
                  {s.ticketsBought && <div className="sub"><b>Tickets:</b> bought</div>}
                  {s.playPrompt && <div className="sub"><b>Game:</b> {s.playPrompt}</div>}
                  {s.backup && <div className="sub"><b>Backup:</b> {s.backup.name}, {s.backup.area}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {plan.connectionPrompts.length > 0 && (
        <>
          <h2>Conversation</h2>
          <ul>{plan.connectionPrompts.map((q, i) => <li key={i}>{q}</li>)}</ul>
        </>
      )}
      {plan.shoppingList.length > 0 && <p><b>Shopping list:</b> {plan.shoppingList.join(", ")}</p>}
      {plan.travelNote && <p className="sub">{plan.travelNote}</p>}
      <div className="foot"><span>Plotosaurus · plotosaur.us</span></div>
    </main>
  );
}
