// Shared data shapes for a Plotosaurus date (Romance mode, v1).

export type Familiarity = "just_met" | "getting_to_know" | "know_well";
export type Payer = "me" | "them" | "both" | "undecided";
export type Setting = "out" | "home" | "either";
export type Outfit = "dress_down" | "as_you_are" | "dress_up" | "surprise";
export type YesNo = "yes" | "no" | "any";
export type TimeOfDay = "daytime" | "evening" | "allday";
export type Route = "one_area" | "move_around";
export type Region = "coastal" | "stay_sd" | "head_east" | "road_trip";

/** One slot on the availability grid: an ISO date (YYYY-MM-DD) and a time of day. */
export interface Slot {
  date: string;
  time: TimeOfDay;
}

/** The five 1–5 scales. 1 = left end, 5 = right end. */
export interface Scales {
  energy: number; // Chill → Physical
  risk: number; // Safe → Daring
  noise: number; // Quiet → Boisterous
  venue: number; // Casual → Fancy
  flavor: number; // Vanilla → Edgy
}

/** Answers both people give (the planner always, the partner unless they trust the planner). */
export interface PersonAnswers {
  scales: Scales;
  outfit: Outfit;
  playLevel: number; // 0 Off, 1 A little, 2 Playful, 3 All in
  alcohol: YesNo;
  cannabis: YesNo;
  avoid: string[]; // things to avoid
  access: string[]; // accessibility needs
  food: string[]; // food preferences and allergies
  notes: string; // free text
  availability: Slot[];
  budget?: number; // total for the date in USD, only for whoever pays
}

export interface PlannerSetup {
  plannerName: string;
  partnerName: string;
  familiarity: Familiarity;
  wantsInput: boolean;
  payer: Payer;
  setting: Setting;
  zip: string;
  distance: number; // miles, 0 = any (phone plans and older dates; no longer offered in the planner)
  route?: Route; // stay in one area (default) or move around the whole range
  regions: Region[];
  sitter: boolean;
  sitterNote: string;
  overBudget: boolean;
  overBudgetMax?: number;
  overBudgetNoLimit?: boolean; // splurge plan with no upper limit
  showPriceToPartner: boolean;
  message: string;
  deadlineHours: number; // 4, 24 or 48
}

export type PartnerStatus = "not_invited" | "waiting" | "answered" | "trusts" | "expired";

export interface PartnerResponse {
  status: PartnerStatus;
  answers?: PersonAnswers;
  hardLimits?: string; // for "I trust the planner"
  respondedAt?: string;
}

/** A dated event a stop is built around. Facts come from our event data, never from Claude. */
export interface StopEvent {
  source: "ticketmaster" | "farmers_market";
  date: string; // YYYY-MM-DD
  time: string; // "7:30 PM"
  endTime?: string; // markets have closing times; shows usually don't
  url: string; // the event page (tickets) or the source list
  price: string; // "$45–120 per ticket", "Ticket price varies", "Free to walk around"
  ticketed: boolean;
}

export interface Stop {
  time: string; // "6:30 PM"
  name: string;
  kind: "food" | "drink" | "activity" | "show" | "outdoors" | "home" | "travel";
  area: string;
  description: string;
  playPrompt: string;
  costEstimate: string;
  booking: "reserve_table" | "buy_tickets" | "book_activity" | "walk_in" | "none";
  bookingTip: string;
  mapsQuery: string;
  phone?: string; // venue phone number from Claude's own knowledge; can be out of date, so the planner checks it
  travelFromPrevious?: string; // e.g. "10 min drive", "5 min walk"; empty for the first stop
  event?: StopEvent; // set when the stop is a real event from our list
  backup?: BackupStop; // walk-in alternative for a stop that needs tickets, a table or a booking
  ticketsBought?: boolean; // set on the chosen plan's view when the planner said they have tickets
}

/** Where to go instead if a stop is sold out, full or can't be booked. */
export interface BackupStop {
  name: string;
  area: string;
  description: string;
  costEstimate: string;
  mapsQuery: string;
}

export interface Plan {
  title: string;
  summary: string;
  date: string; // YYYY-MM-DD
  startTime: string; // "6:00 PM"
  endTime: string; // "10:30 PM"
  costLevel: number; // 1–4
  totalEstimate: string; // "$120–150 for two"
  isOverBudget: boolean;
  overBudgetReason: string;
  stops: Stop[];
  connectionPrompts: string[];
  shoppingList: string[];
  travelNote: string;
}

/** Points at one stop in one option: rec.rounds[round].plans[plan].stops[stop]. */
export interface StopRef {
  round: number;
  plan: number;
  stop: number;
}

export interface Round {
  createdAt: string;
  feedbackReasons: string[];
  feedbackText: string;
  plans: Plan[];
  source: "claude" | "sample";
  kind?: "options" | "mix"; // "mix" = one plan the planner built from stops in earlier options
  mixedFrom?: StopRef[]; // the stops a mix was made from
  usage?: { model: string; inputTokens: number; outputTokens: number; costUsd: number; seconds: number };
}

export interface DateRecord {
  id: string;
  createdAt: string;
  mode: "romance";
  plannerToken: string;
  partnerToken: string;
  setup: PlannerSetup;
  planner: PersonAnswers;
  plannerBudgetGuess?: number; // when the partner pays
  deadline?: string; // ISO
  partner: PartnerResponse;
  rounds: Round[];
  chosen?: { round: number; index: number; reveal: "full" | "hints"; shareCost?: boolean; chosenAt: string };
  ownerEmail?: string; // set once the planner signs in
  demo?: boolean; // demo date: sample plans, no Claude calls
  voice?: { phone?: string; callId?: string; status?: "making" | "ready" | "failed"; recognized?: boolean; emailed?: boolean }; // made by a call to Plottie
  favorite?: boolean; // starred by the planner on My dates
  bookings?: Booking[]; // booking calls Plottie makes to venues, one per stop
  calendarInvite?: CalendarInvite; // the emailed invite we can update later
  tickets?: TicketAnswer[]; // the planner's answers for stops that need tickets (Plottie never calls these)
  saved?: { round: number; index: number }[]; // options the planner saved for later
  copiedFrom?: string; // planner token of the date this one was copied from ("Reuse this date")
}

// ---- Booking calls (Plottie calls a venue to reserve) ----
export type BookingStatus =
  | "waiting" // confirmed by the planner, waiting for a quiet-hours window
  | "calling" // call in progress
  | "booked"
  | "other_times" // venue offered other times outside the planner's window
  | "no_tables"
  | "waitlist" // venue offered a waitlist; Plottie didn't join
  | "needs_card" // venue wants a card or deposit; Plottie never gives one
  | "refused_ai" // venue doesn't take AI calls
  | "wrong_number"
  | "set_menu" // only a special or set menu that day; Plottie reports instead of booking
  | "wish_unavailable" // planner required a table wish and the venue couldn't give it
  | "needs_phone" // venue needs a phone number and the planner gave none
  | "no_answer" // voicemail or no answer on every try
  | "failed"; // call dropped, ran out of time, or something else went wrong

export type TableWishStatus = "promised" | "noted" | "not_available" | "not_asked";
export type Seating = "inside" | "patio" | "covered_patio" | "unknown";

export interface BookingAttempt {
  at: string; // ISO time the call was placed
  callId?: string;
  outcome?: string; // what Plottie reported, or how the call ended
  disconnection?: string; // Retell's disconnection_reason
  seconds?: number;
  costUsd?: number;
}

/** "Did you get the tickets?" bought = Yes, not_yet = Not yet, new_option = Need new option (deciding),
 *  backup = switched to the stop's backup. One answer per stop; the latest wins. */
export type TicketStatus = "bought" | "not_yet" | "new_option" | "backup";
export interface TicketAnswer {
  stop: number; // index into the chosen plan's stops
  status: TicketStatus;
  at: string; // ISO
}

export interface Booking {
  id: string;
  stop: number; // index into the chosen plan's stops
  venue: string;
  phone: string; // E.164, e.g. +16195551234
  partySize: number;
  date: string; // YYYY-MM-DD
  time: string; // "7:00 PM"
  flexMinutes: 0 | 30 | 60;
  name: string; // name for the reservation
  notes: string; // for the host
  patio: "ok" | "not_ok" | "unknown"; // weather rule passed to Plottie
  weather?: string; // forecast summary used for the patio rule
  status: BookingStatus;
  createdAt: string;
  nextCallAt?: string; // ISO; when the next try may happen
  attempts: BookingAttempt[];
  result?: { bookedTime?: string; seating?: Seating; tableWish?: { status: TableWishStatus; detail?: string }; tableLimitMinutes?: number; otherTimes?: string; notes?: string };
  emailed?: boolean;
  demo?: boolean;
  occasion?: string; // "Date night", "Anniversary", "Birthday", or "" for don't mention
  seating?: string[];
  wishRequired?: boolean; // true: don't book without a table wish // preferences, e.g. "Booth", "Window or view"
  contactPhone?: string; // E.164; given to the host only if they ask
  bookedBy?: "plottie" | "planner"; // "planner" = they booked it themselves and told us the time
}

/** A calendar invite emailed to the planner. Same UID + higher sequence = the calendar moves the event. */
export interface CalendarInvite {
  email: string;
  sequence: number;
  sentAt: string;
  start: string; // what the invite last said, to tell when an update is needed
  end: string;
  note: string;
}
