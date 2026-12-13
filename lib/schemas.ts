// Request validation.
import { z } from "zod";

const yesNo = z.enum(["yes", "no", "any"]);
const scale = z.number().int().min(1).max(5);
const shortList = z.array(z.string().max(80)).max(20);

export const AnswersSchema = z.object({
  scales: z.object({ energy: scale, risk: scale, noise: scale, venue: scale, flavor: scale }),
  outfit: z.enum(["dress_down", "as_you_are", "dress_up", "surprise"]),
  playLevel: z.number().int().min(0).max(3),
  alcohol: yesNo,
  cannabis: yesNo,
  avoid: shortList,
  access: shortList,
  food: shortList,
  notes: z.string().max(500),
  availability: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.enum(["daytime", "evening", "allday"]) })).max(21),
  budget: z.number().min(0).max(1000000).optional(),
});

export const SetupSchema = z.object({
  plannerName: z.string().trim().min(1).max(40),
  partnerName: z.string().trim().min(1).max(40),
  familiarity: z.enum(["just_met", "getting_to_know", "know_well"]),
  wantsInput: z.boolean(),
  payer: z.enum(["me", "them", "both", "undecided"]),
  setting: z.enum(["out", "home", "either"]),
  zip: z.string().max(10),
  distance: z.number().int().min(0).max(200),
  route: z.enum(["one_area", "move_around"]).optional(),
  regions: z.array(z.enum(["coastal", "stay_sd", "head_east", "road_trip"])).max(4),
  sitter: z.boolean(),
  sitterNote: z.string().max(200),
  overBudget: z.boolean(),
  overBudgetMax: z.number().min(0).max(1000000).optional(),
  overBudgetNoLimit: z.boolean().optional(),
  showPriceToPartner: z.boolean(),
  message: z.string().max(500),
  deadlineHours: z.union([z.literal(4), z.literal(24), z.literal(48)]),
});

export const CreateSchema = z.object({
  inviteCode: z.string().max(100).optional(),
  demo: z.boolean().optional(),
  setup: SetupSchema,
  planner: AnswersSchema,
  plannerBudgetGuess: z.number().min(0).max(100000).optional(),
});

export const PartnerSchema = z.discriminatedUnion("choice", [
  z.object({ choice: z.literal("answer"), answers: AnswersSchema }),
  z.object({ choice: z.literal("trust"), agree: z.literal(true), hardLimits: z.string().max(300) }),
]);
