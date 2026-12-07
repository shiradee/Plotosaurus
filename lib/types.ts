// Shared data shapes for a Plotosaurus date (Romance mode, v1).

export type Familiarity = "just_met" | "getting_to_know" | "know_well";
export type Payer = "me" | "them" | "both" | "undecided";
export type Setting = "out" | "home" | "either";
export type Outfit = "dress_down" | "as_you_are" | "dress_up" | "surprise";
export type YesNo = "yes" | "no" | "any";
export type TimeOfDay = "daytime" | "evening";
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
  distance: number; // miles, 0 = any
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
  travelFromPrevious?: string; // e.g. "10 min drive", "5 min walk"; empty for the first stop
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

export interface Round {
  createdAt: string;
  feedbackReasons: string[];
  feedbackText: string;
  plans: Plan[];
  source: "claude" | "sample";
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
}
