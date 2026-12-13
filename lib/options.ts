// Labels and choices shown in the forms. Plain, descriptive UX copy.
import type { Scales, Slot, TimeOfDay } from "./types";

export const TZ = "America/Los_Angeles";

export const SCALES: { key: keyof Scales; label: string; left: string; right: string }[] = [
  { key: "energy", label: "Activity level", left: "Relaxed", right: "Active" },
  { key: "risk", label: "Adventure level", left: "Familiar", right: "Daring" },
  { key: "noise", label: "Noise level", left: "Quiet", right: "Lively" },
  { key: "venue", label: "Venue style", left: "Casual", right: "Fancy" },
  { key: "flavor", label: "Date style", left: "Classic", right: "Unusual" },
];

export const PLAY_LEVELS = [
  { value: 0, label: "Off", hint: "Just the plan" },
  { value: 1, label: "A little", hint: "One light prompt per stop" },
  { value: 2, label: "Playful", hint: "A prompt per stop, plus one small game" },
  { value: 3, label: "All in", hint: "A themed date with a challenge all night" },
];

export const OUTFITS = [
  { value: "dress_down", label: "Dress down" },
  { value: "as_you_are", label: "Come as you are" },
  { value: "dress_up", label: "Dress up" },
  { value: "surprise", label: "Surprise me" },
] as const;

export const FAMILIARITY = [
  { value: "just_met", label: "We just met" },
  { value: "getting_to_know", label: "Getting to know each other" },
  { value: "know_well", label: "We know each other well" },
] as const;

export const PAYERS = [
  { value: "me", label: "I am" },
  { value: "them", label: "They are" },
  { value: "both", label: "Both of us" },
  { value: "undecided", label: "Not decided yet" },
] as const;

export const SETTINGS = [
  { value: "out", label: "Going out" },
  { value: "home", label: "Staying in" },
  { value: "either", label: "Either is fine" },
] as const;

export const DISTANCES = [
  { value: 10, label: "Close to home", hint: "Up to 10 miles" },
  { value: 40, label: "Anywhere in San Diego County", hint: "Up to 40 miles" },
  { value: 90, label: "Day trip", hint: "40 to 90 miles, about 1 to 2 hours each way. For example Temecula, Julian, Anza-Borrego or Orange County." },
  { value: 0, label: "Any distance", hint: "No limit" },
];
export const DAY_TRIP_MILES = 90;

export const ROUTES = [
  { value: "one_area", label: "Stay in one area", hint: "Drive once, then walk or take short hops." },
  { value: "move_around", label: "Move around", hint: "Stops in different parts of the area, with a drive between them." },
] as const;

/** Older plans saved 5, 25 or 50 miles. Map them onto the current choices. */
export function normalizeDistance(d: number): number {
  if (!d) return 0;
  if (d <= 10) return 10;
  if (d <= 50) return 40;
  return 90;
}

/** Starting points that set the five scales, dress code and games in one tap. */
export const STYLE_PRESETS: { id: string; label: string; hint: string; scales: Scales; outfit: "dress_down" | "as_you_are" | "dress_up" | "surprise"; playLevel: number }[] = [
  { id: "relaxed", label: "Relaxed and classic", hint: "Quiet places, low activity, nothing unusual", scales: { energy: 2, risk: 2, noise: 2, venue: 3, flavor: 2 }, outfit: "as_you_are", playLevel: 1 },
  { id: "night_out", label: "Fun night out", hint: "Lively places, a bit active, one small game", scales: { energy: 3, risk: 3, noise: 4, venue: 3, flavor: 3 }, outfit: "as_you_are", playLevel: 2 },
  { id: "new", label: "Try something new", hint: "Unusual activities and more adventure", scales: { energy: 4, risk: 4, noise: 3, venue: 2, flavor: 5 }, outfit: "dress_down", playLevel: 2 },
  { id: "dressed_up", label: "Dressed up", hint: "A fancy venue, dress up, quieter", scales: { energy: 2, risk: 2, noise: 2, venue: 5, flavor: 3 }, outfit: "dress_up", playLevel: 1 },
];

export const REGIONS = [
  { value: "coastal", label: "Keep it coastal" },
  { value: "stay_sd", label: "Stay in San Diego" },
  { value: "head_east", label: "Head east" },
  { value: "road_trip", label: "Road trip to Orange County or LA is OK" },
] as const;

export const AVOID_CHOICES = ["Crowds", "Heights", "Water activities", "Loud music", "Late nights", "Long drives"];
export const ACCESS_CHOICES = [
  "Step-free or wheelchair access",
  "Accessible parking",
  "Guaranteed seating",
  "Short walking distances",
  "Low noise",
];
export const FOOD_CHOICES = ["Vegetarian", "Vegan", "Gluten-free", "No seafood", "Shellfish allergy", "Nut allergy", "Dairy-free"];

export const FEEDBACK_REASONS = [
  "Too expensive",
  "Too far",
  "Too fancy",
  "Too low-key",
  "Not active enough",
  "Been there",
  "Wrong time of day",
];

export const DEADLINES = [
  { value: 4, label: "4 hours" },
  { value: 24, label: "24 hours" },
  { value: 48, label: "2 days" },
];

export const defaultScales = (): Scales => ({ energy: 3, risk: 3, noise: 3, venue: 3, flavor: 3 });

/** The next 7 days in San Diego time, as YYYY-MM-DD plus a short label. */
export function nextSevenDays(from = new Date()): { date: string; label: string }[] {
  const out: { date: string; label: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(from.getTime() + i * 86400000);
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const label = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" }).format(d);
    out.push({ date, label: i === 0 ? `Today, ${label.split(", ")[1]}` : label });
  }
  return out;
}

export function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
}

export const slotKey = (s: Slot) => `${s.date}|${s.time}`;
export const TIMES: { value: TimeOfDay; label: string }[] = [
  { value: "daytime", label: "Daytime" },
  { value: "evening", label: "Evening" },
  { value: "allday", label: "All day" },
];
