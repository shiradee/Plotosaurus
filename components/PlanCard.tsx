import type { Plan } from "@/lib/types";
import { bookingLink, mapsLink } from "@/lib/links";
import { formatDay } from "@/lib/options";

const BACKUP_LEAD: Partial<Record<string, string>> = {
  buy_tickets: "If it's sold out",
  reserve_table: "If there's no table",
  book_activity: "If it's fully booked",
};

export function PlanCard({ plan, showCost = true, showBooking = true, eyebrow, lede, stopFooter, children }: {
  plan: Plan; showCost?: boolean; showBooking?: boolean;
  eyebrow?: React.ReactNode; // label above the title, e.g. "Option 2" or "Your mix"
  lede?: React.ReactNode; // short note under the summary
  stopFooter?: (stopIndex: number) => React.ReactNode; // extra control under each stop, e.g. "Add to a mix"
  children?: React.ReactNode;
}) {
  const meta = [formatDay(plan.date), `${plan.startTime}–${plan.endTime}`, showCost && plan.totalEstimate, `${plan.stops.length} stops`].filter(Boolean).join(" · ");
  return (
    <article className={`plan${plan.isOverBudget ? " over" : ""}`}>
      {(eyebrow || plan.isOverBudget) && (
        <div className="eyebrow" style={plan.isOverBudget ? { color: "#B34A1F" } : undefined}>
          {[eyebrow, plan.isOverBudget && "Over-budget option"].filter(Boolean).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, " · ", x] : [x]), [])}
        </div>
      )}
      <div className="stack-sm" style={{ gap: 4 }}>
        <h3>{plan.title}</h3>
        <p className="meta">{meta}</p>
        <p style={{ fontSize: 15 }}>{plan.summary}</p>
        {plan.isOverBudget && plan.overBudgetReason && <p className="small" style={{ color: "#8a3a16" }}>{plan.overBudgetReason}</p>}
        {lede}
      </div>
      <div className="route">
        {plan.stops.map((s, i) => {
          const maps = mapsLink(s);
          const book = showBooking ? bookingLink(s, plan.date) : null;
          return (
            <div className="stop" key={i}>
              {i > 0 && s.travelFromPrevious && <p className="small muted" style={{ margin: "0 0 4px" }}>{s.travelFromPrevious}</p>}
              <div className="stop-head">
                <span className="stop-time">{s.time}</span>
                <span>
                  <span className="stop-name">{s.name}</span>
                  <span className="stop-area"> · {s.area}{showCost && s.costEstimate ? ` · ${s.costEstimate}` : ""}</span>
                </span>
              </div>
              {s.event && (
                <p className="small">
                  <span className="tag">Event</span>
                  Happening {formatDay(s.event.date)}, {s.event.endTime ? `${s.event.time} to ${s.event.endTime}` : s.event.time}
                  {showCost && ` · ${s.event.ticketed ? s.event.price : "Free, no tickets"}`}
                </p>
              )}
              <p className="small" style={{ color: "var(--ink-2)" }}>{s.description}</p>
              {s.playPrompt && <p className="small"><span className="tag">Game</span>{s.playPrompt}</p>}
              {showBooking && s.bookingTip && <div className="tip"><b>Booking tip:</b> {s.bookingTip}</div>}
              {showBooking && s.backup && (
                <p className="small">
                  <span className="tag">Backup</span>
                  {BACKUP_LEAD[s.booking] ?? "If you can't book it"}: <b>{s.backup.name}</b>
                  {" "}· {s.backup.area}{showCost && s.backup.costEstimate ? ` · ${s.backup.costEstimate}` : ""}. {s.backup.description}
                  {s.backup.mapsQuery && <> <a href={mapsLink({ ...s, mapsQuery: s.backup.mapsQuery })!} target="_blank" rel="noopener noreferrer">Map</a></>}
                </p>
              )}
              {(maps || book || s.event) && (
                <div className="links">
                  {maps && <a href={maps} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>}
                  {book && <a href={book.href} target="_blank" rel="noopener noreferrer">{book.label}</a>}
                  {s.event?.source === "farmers_market" && <a href={s.event.url} target="_blank" rel="noopener noreferrer">From the County farmers market list</a>}
                </div>
              )}
              {stopFooter?.(i)}
            </div>
          );
        })}
      </div>
      {plan.connectionPrompts.length > 0 && (
        <div className="stack-sm" style={{ gap: 6 }}>
          {plan.connectionPrompts.map((q, i) => <p key={i} className="small"><span className="tag conv">Conversation</span>{q}</p>)}
        </div>
      )}
      {plan.shoppingList.length > 0 && <p className="small"><b>Shopping list:</b> {plan.shoppingList.join(", ")}</p>}
      {plan.travelNote && <p className="small muted">{plan.travelNote}</p>}
      {children}
    </article>
  );
}
