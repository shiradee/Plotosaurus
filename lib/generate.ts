// Makes three date plans. Calls Claude on the server; falls back to sample plans when no API key is set.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { DateRecord, Plan, Round, Stop } from "./types";
import { combine, type Combined } from "./merge";
import { costUsd, planModel } from "./spend";
import { DAY_TRIP_MILES, FAMILIARITY, OUTFITS, PLAY_LEVELS, REGIONS, SCALES, formatDay } from "./options";
import { sunTimes } from "./sun";
import { eventLines, eventsFor, RADIUS_LOCAL, RADIUS_ROAD_TRIP, type EventOption } from "./events";

export const StopSchema = z.object({
  time: z.string().describe('Start time like "6:30 PM"'),
  name: z.string().describe("Real venue or place name, or a short activity name for stay-in stops"),
  kind: z.enum(["food", "drink", "activity", "show", "outdoors", "home", "travel"]),
  area: z.string().describe('Neighborhood and city, e.g. "Little Italy, San Diego". "At home" for stay-in stops.'),
  description: z.string().describe("One or two plain sentences on what you do here"),
  playPrompt: z.string().describe("The play or connection prompt for this stop. Empty string if play level is Off."),
  costEstimate: z.string().describe('Estimated cost for two, e.g. "$60–80" or "Free"'),
  booking: z.enum(["reserve_table", "buy_tickets", "book_activity", "walk_in", "none"]),
  bookingTip: z.string().describe('Practical booking advice, e.g. "Books out 2 weeks ahead" or "No reservations; expect a line after 7 PM". Empty if none.'),
  mapsQuery: z.string().describe("Search text for Google Maps: venue name plus city. Empty for stay-in stops."),
  phone: z.string().describe('The venue\'s phone number, like "(619) 555-0123", only if booking is reserve_table, buy_tickets or book_activity and you are confident of it. Empty otherwise. Never guess a number.'),
  travelFromPrevious: z.string().describe('Travel from the previous stop, e.g. "10 min drive" or "5 min walk". Empty for the first stop.'),
  eventId: z.string().describe('If this stop is one of the listed events, its id, like "E3". Empty otherwise.'),
  backup: z.object({
    name: z.string().describe("Real place name. Empty if this stop needs no tickets, reservation or booking."),
    area: z.string(),
    description: z.string().describe("One plain sentence on what you do there instead"),
    costEstimate: z.string().describe('Estimated cost for two, e.g. "$40–60" or "Free"'),
    mapsQuery: z.string(),
  }).describe("If booking is reserve_table, buy_tickets or book_activity: a walk-in alternative close by, open at the same time, that needs no tickets or reservation and fits the same budget and settings. All fields empty otherwise."),
});

export const PlanSchema = z.object({
  title: z.string().describe('Descriptive title of what happens, e.g. "Kayaking in La Jolla, then tacos". No puns.'),
  summary: z.string().describe("One sentence describing the date"),
  date: z.string().describe("YYYY-MM-DD, one of the available dates"),
  startTime: z.string(),
  endTime: z.string(),
  costLevel: z.number().int().describe("1 to 4, like $ to $$$$"),
  totalEstimate: z.string().describe('Total for two, e.g. "$140–180 for two"'),
  isOverBudget: z.boolean(),
  overBudgetReason: z.string().describe("If over budget: what the extra money buys. Otherwise empty."),
  stops: z.array(StopSchema).describe("2 to 4 stops in time order. An all-day date can have up to 6."),
  connectionPrompts: z.array(z.string()).describe("2 or 3 conversation questions that help them connect"),
  shoppingList: z.array(z.string()).describe("Items to buy for stay-in plans. Empty otherwise."),
  travelNote: z.string().describe("Driving time and parking notes, or a driver reminder if drinks are in the plan. Empty if not useful."),
});

const ResultSchema = z.object({ plans: z.array(PlanSchema).describe("Exactly three plans") });

const SYSTEM = `You plan single-day dates in San Diego County for Plotosaurus, a free date-planning web app.

Rules:
- Suggest real, currently operating places you are confident exist. Prefer well-known, well-reviewed spots. Never invent a venue. If unsure a place exists, use a different one.
- Same-day road trips to Orange County or Los Angeles are allowed only when the planner allows road trips or picks a day trip. Include drive time.
- Day trip: at least one of the three plans goes 40 to 90 miles from the starting point (for example Temecula, Julian, Anza-Borrego, Orange County) and fits the available time with the drive both ways. The other plans may stay closer.
- Accessibility needs, food restrictions, things to avoid, hard limits and alcohol rules are hard filters. Never break them.
- Scales run 1 to 5. Never go past the given level for activity, adventure, noise and date style.
- Venue style must fit the budget. Fancy places only when the budget allows.
- Stay within the budget for two: the top of each plan's totalEstimate is at or under the budget. Never suggest a pricier plan unless an over-budget maximum is given below. If an over-budget maximum is given, exactly one plan may go over (up to that maximum) and must set isOverBudget with a reason. The other plans stay in budget.
- If the over-budget option has no limit, exactly one plan should be a true once-in-a-lifetime splurge: private charters, helicopter or yacht time, private chefs, chef's counters, suites, or exclusive experiences. Use only real, bookable services in the area, give an honest cost estimate, and set isOverBudget with what the money buys. The other two plans stay in budget.
- Large budgets ($1,000 or more) should feel noticeably special: premium seats, tasting menus, private guides, spa time, or a luxury hotel stay.
- Make the three plans clearly different from each other (for example: one active, one food-focused, one unusual or stay-in), unless the notes make a specific request.
- A specific request in the notes (an activity, a start time, a length, an area) is a must-have: every plan includes it. Only a request that sets the whole date ("just a cocktail at sunset", "only dinner") limits the plans to that. Otherwise build around it and keep the three plans clearly different, using shows, theater, live music, classes, museums, games, outdoor adventures and local oddities, not only food and drinks.
- Unless food or drinks are the request, at least one plan centers on something to do or see (a show, class, tour, game or outdoor activity), not a restaurant or bar.
- Relationship stage sets the shape: early dates favor public, talking-friendly places and an easy end time. Couples who know each other well get more novelty.
- Play level: Off means empty playPrompt. A little = one light prompt per stop. Playful = a prompt per stop plus one small game. All in = a theme or challenge across the whole date.
- Write in plain, descriptive language. No marketing tone, no puns in titles, no exclamation marks.
- Use only dates and times of day from the availability list. Daytime means 9 AM to 5 PM, evening means 5 PM to 11 PM, all day means 9 AM to 11 PM (a full-day date with room for a drive). An exact start time or length in the notes overrides these windows.
- Every stop must be open at its planned time on that day of the week. Many coffee shops and cafes close by mid-afternoon; don't plan one after 3 PM unless you're confident of its hours. If you're not sure of a place's hours, pick another place, or add "Check hours before you go" to bookingTip.
- Match the number of food and drink stops to the pace. For a relaxed or chill date (activity 1 or 2), plan one main food or drink venue; a short dessert or coffee stop after it is fine, or a walk. Never send a relaxed date to drinks, then dinner, then a third place. Livelier dates can have two food or drink stops. Never more than two unless the person asks. No bar-hopping unless asked. Fill extra time with a walk, a viewpoint or a free activity close by.
- Route. "Stay in one area": after the first stop, keep stops within a short drive or walk of each other. "Move around": spread the stops across different parts of the allowed distance (for example breakfast on the coast, an event inland, sunset on the bay), with a drive between stops. Give each drive in travelFromPrevious and keep total driving reasonable for the time available. All-day dates can have up to 6 stops, still with no more than two sit-down meals.
- Never assume either person's gender, or that the couple is a man and a woman. Refer to them by name. If the notes say who they are (for example a same-sex couple), favor places where they will feel welcome.
- No mystery stops. Don't make a "surprise destination" unless the person asks for a surprise. If they do, name the place in the plan anyway (the planner knows it), and say in bookingTip how to keep it a secret from their date, for example "Don't tell them where you're going until you park."
- Dated events: use a concert, show, festival, market or other event that happens on a specific day only if it is in the "Events on these days" list. Set eventId to its id, use its date, and start the stop at its start time (for a market, any time while it is open). Never invent a dated event or its time. Places that are open every day are always fine.
- An event must fit the person's settings like any other stop: budget (ticket prices are per person), noise, drinks, accessibility and the time window. Use an event when it makes the date better, not just because it is listed. At most one ticketed event per plan.
- Every stop that needs tickets, a reservation or a booking gets a backup: a walk-in place close by, open at the same time, with no tickets or reservation needed, that keeps the date's feel (live music at a bar for a sold-out concert, a walk-in restaurant for a booked-up one). Never use a dated event as a backup.
- For a sit-down restaurant, cost estimates assume one shared appetizer, two entrees and two drinks (one each), with tax and tip. If alcohol is off, count non-alcoholic drinks. The budget always wins: with a small budget (under about $60 for two), skip sit-down dinners and pick cheap or free things instead, like tacos or a food truck, a shared dessert, a picnic, a free event, a viewpoint or a walk, and estimate what those really cost.
- Each availability line gives the sunset time for that day. Time any sunset stop to start 20 to 30 minutes before it, and don't plan outdoor views after dark.`;

export function describe(rec: DateRecord, c: Combined, events: EventOption[] = []): string {
  const s = rec.setup;
  const fam = FAMILIARITY.find((f) => f.value === s.familiarity)?.label;
  const play = PLAY_LEVELS[c.playLevel]?.label;
  const outfit = OUTFITS.find((o) => o.value === c.outfit)?.label;
  const scaleLines = SCALES.map((sc) => `- ${sc.label} (${sc.left} 1 → ${sc.right} 5): ${c.scales[sc.key]}`).join("\n");
  const regions = s.regions.map((r) => REGIONS.find((x) => x.value === r)?.label).join(", ") || "No preference";
  const slots = c.slots.map((sl) => `- ${formatDay(sl.date)} (${sl.date}), ${sl.time} (sunset ${sunTimes(sl.date).sunset})`).join("\n");
  const settingText = { out: "Going out", home: "Staying in at home", either: "Either going out or staying in; at least one plan should stay in" }[s.setting];

  return `Date details
- How well they know each other: ${fam}
- Setting: ${settingText}
- Starting ZIP code: ${s.zip || "San Diego"}; maximum distance: ${s.distance === DAY_TRIP_MILES ? "day trip, 40 to 90 miles" : s.distance ? `${s.distance} miles` : "any"}
- Area preferences: ${regions}
- Route: ${s.route === "move_around" ? "Move around: stops in different parts of the area" : "Stay in one area"}
- Budget for two: ${c.budget ? `$${c.budget}` : "not given, keep it moderate"}${c.overBudgetNoLimit ? "; one over-budget splurge plan allowed with no upper limit" : c.overBudgetMax ? `; over-budget option allowed up to $${c.overBudgetMax}` : ""}
- Outfit: ${outfit}
- Play level: ${play}
- Alcohol: ${c.alcohol === "none" ? "No alcohol anywhere in the plan" : "Fine"}
- Cannabis: ${c.cannabis === "ok" ? "Cannabis-friendly (21+); no driving afterward" : "Not included"}

Scales
${scaleLines}

Hard filters
- Things to avoid: ${c.avoid.join(", ") || "none"}
- Accessibility needs: ${c.access.join(", ") || "none"}
- Food preferences and allergies: ${c.food.join(", ") || "none"}
- Partner's hard limits: ${c.hardLimits || "none"}

Notes from them: ${c.notes.join(" / ") || "none"}

Available times (use only these)
${slots}
${c.slotsNote ? `(${c.slotsNote})` : ""}

Events on these days (the only dated events you may use)
${events.length ? eventLines(events) : "None found. Don't plan around a dated event."}`;
}

function feedbackText(rec: DateRecord, reasons: string[], text: string): string {
  if (!rec.rounds.length) return "";
  const earlier = rec.rounds.filter((r) => r.kind !== "mix").flatMap((r) => r.plans.map((p) => `- ${p.title} (${p.stops.map((st) => st.name).join(", ")})`)).join("\n");
  return `\n\nEarlier options the planner passed on (do not repeat these places):\n${earlier}\n\nWhat was off: ${[...reasons, text].filter(Boolean).join("; ") || "not specified"}. Adjust the next three options for this.`;
}

export async function makePlans(rec: DateRecord, reasons: string[] = [], text = "", opts: { model?: string } = {}): Promise<Round> {
  const c = combine(rec);
  const base = { createdAt: new Date().toISOString(), feedbackReasons: reasons, feedbackText: text };

  if (!process.env.ANTHROPIC_API_KEY || rec.demo) {
    return { ...base, plans: samplePlans(c), source: "sample" };
  }

  const model = opts.model ?? planModel();
  // Haiku has no server-side fallback; Opus and Sonnet fall back on a refusal.
  const fallback = model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };
  const client = new Anthropic();
  const started = Date.now();
  const farOk = rec.setup.regions.includes("road_trip") || rec.setup.distance === 0 || rec.setup.distance > RADIUS_LOCAL;
  const events = await eventsFor(c.slots, farOk ? RADIUS_ROAD_TRIP : RADIUS_LOCAL).catch(() => [] as EventOption[]);
  const response = await client.beta.messages.parse({
    model,
    max_tokens: 16000,
    ...fallback,
    output_config: { effort: "medium", format: betaZodOutputFormat(ResultSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: describe(rec, c, events) + feedbackText(rec, reasons, text) + "\n\nMake three plans." }],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("Couldn't make plans this time. Please try again.");
  }
  const plans = response.parsed_output.plans.slice(0, 3).map((p) => withEvents(clean(p), events));
  const { input_tokens, output_tokens } = response.usage;
  const usage = { model: response.model, inputTokens: input_tokens, outputTokens: output_tokens, costUsd: costUsd(response.model, input_tokens, output_tokens), seconds: Math.round((Date.now() - started) / 1000) };
  return { ...base, plans, source: "claude", usage };
}

type ParsedPlan = z.infer<typeof PlanSchema>;

/** Swaps Claude's event ids for the event facts from our own data, so dates, times and links can't be made up,
 *  and keeps a backup only on stops that need tickets, a table or a booking. */
export function withEvents(p: ParsedPlan, events: EventOption[]): Plan {
  return {
    ...p,
    stops: p.stops.map(({ eventId, backup: b, ...rest }) => {
      const e = eventId ? events.find((x) => x.id === eventId.trim()) : undefined;
      let s: Stop = rest;
      if (e) {
        const { id: _id, name: _n, venue: _v, area: _a, category: _c, ...event } = e;
        s = { ...s, event, booking: e.ticketed ? "buy_tickets" : s.booking === "buy_tickets" ? "walk_in" : s.booking };
      }
      const needsBooking = s.booking === "reserve_table" || s.booking === "buy_tickets" || s.booking === "book_activity";
      return needsBooking && b.name.trim() ? { ...s, backup: b } : s;
    }),
  };
}

export function clean<T extends ParsedPlan | Plan>(p: T): T {
  return { ...p, costLevel: Math.min(4, Math.max(1, Math.round(p.costLevel))) };
}

// Sample plans for local development without an API key. Real places, fixed content.
function samplePlans(c: Combined): Plan[] {
  const slot = c.slots[0] ?? { date: new Date().toISOString().slice(0, 10), time: "evening" };
  const evening = slot.time === "evening";
  const p = (on: boolean, text: string) => (c.playLevel > 0 && on ? text : "");
  return [
    {
      title: evening ? "Sunset at La Jolla Cove, then dinner in La Jolla" : "Kayaking at La Jolla Shores, then lunch",
      summary: "A walk along the coast followed by a sit-down meal nearby.",
      date: slot.date,
      startTime: evening ? "4:30 PM" : "10:00 AM",
      endTime: evening ? "8:30 PM" : "2:00 PM",
      costLevel: 2,
      totalEstimate: "$90–130 for two",
      isOverBudget: false,
      overBudgetReason: "",
      stops: [
        { time: evening ? "4:30 PM" : "10:00 AM", name: "La Jolla Cove", kind: "outdoors", area: "La Jolla, San Diego", description: "Walk the coastal path and watch the sea lions.", playPrompt: p(true, "Take one photo of each other here, without posing."), costEstimate: "Free", booking: "none", bookingTip: "Street parking fills up by late afternoon; try the Coast Blvd lots.", mapsQuery: "La Jolla Cove, La Jolla CA" },
        { time: evening ? "6:30 PM" : "12:30 PM", name: "George's at the Cove (Ocean Terrace)", kind: "food", area: "La Jolla, San Diego", description: "Rooftop terrace with ocean views and a casual menu.", playPrompt: p(true, "Order for each other."), costEstimate: "$80–120", booking: "reserve_table", bookingTip: "Terrace tables at sunset book out about a week ahead.", mapsQuery: "George's at the Cove, La Jolla CA" },
      ],
      connectionPrompts: ["What's a small thing that made you happy this week?", "Where would you go if you had a free day with no plans?"],
      shoppingList: [],
      travelNote: "About 20 minutes from downtown San Diego without traffic.",
    },
    {
      title: "Balboa Park museums and a walk, then Liberty Public Market",
      summary: "An afternoon of art and gardens, then a food hall where you each pick a dish.",
      date: slot.date,
      startTime: evening ? "5:00 PM" : "11:00 AM",
      endTime: evening ? "9:00 PM" : "4:00 PM",
      costLevel: 1,
      totalEstimate: "$50–80 for two",
      isOverBudget: false,
      overBudgetReason: "",
      stops: [
        { time: evening ? "5:00 PM" : "11:00 AM", name: "Mingei International Museum", kind: "activity", area: "Balboa Park, San Diego", description: "Folk art and design museum with a good café.", playPrompt: p(true, "Each pick the piece you'd take home and explain why."), costEstimate: "$30", booking: "buy_tickets", bookingTip: "Check the museum's hours before you go; some days close early.", mapsQuery: "Mingei International Museum, San Diego" },
        { time: evening ? "7:00 PM" : "1:30 PM", name: "Liberty Public Market", kind: "food", area: "Point Loma, San Diego", description: "Food hall with dozens of counters. Split up, buy one dish each, and share.", playPrompt: p(true, "Pick a dish for the other person without telling them what it is."), costEstimate: "$30–50", booking: "walk_in", bookingTip: "No reservations. Busiest on weekend evenings.", mapsQuery: "Liberty Public Market, San Diego" },
      ],
      connectionPrompts: ["What's something you've changed your mind about recently?", "What's a smell that takes you straight back to childhood?"],
      shoppingList: [],
      travelNote: "Free parking at Liberty Station.",
    },
    {
      title: "Cook a three-course dinner together at home",
      summary: "Shop together, cook together, and eat by candlelight at your own table.",
      date: slot.date,
      startTime: "5:30 PM",
      endTime: "9:30 PM",
      costLevel: 1,
      totalEstimate: "$40–60 for two",
      isOverBudget: false,
      overBudgetReason: "",
      stops: [
        { time: "5:30 PM", name: "Grocery run together", kind: "activity", area: "Your neighborhood", description: "Each of you picks one course and buys its ingredients without showing the other.", playPrompt: p(true, "Set a $15 limit per course."), costEstimate: "$40–60", booking: "none", bookingTip: "", mapsQuery: "" },
        { time: "6:30 PM", name: "Cook and eat at home", kind: "home", area: "At home", description: "Cook side by side, then sit down for dinner with the lights low.", playPrompt: p(true, "Dress up for dinner at your own kitchen table."), costEstimate: "Free", booking: "none", bookingTip: "", mapsQuery: "" },
      ],
      connectionPrompts: ["What's a small thing I do that you love?", "What's one thing you want more of this year?"],
      shoppingList: ["Candles", "Ingredients for three courses", "A playlist you both pick"],
      travelNote: "",
    },
  ];
}
