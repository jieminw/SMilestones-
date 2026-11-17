/**
 * The questions asked when someone creates an account, and the rules for each step.
 * Pure data and functions (no Vue), so the rules are unit-tested. The answers are saved on the
 * Supabase user as `user_metadata.onboarding`, so they need no database migration.
 */

export interface Option {
  value: string;
  label: string;
  hint?: string;
}

export const ROLES: Option[] = [
  { value: "boyfriend", label: "Boyfriend" },
  { value: "girlfriend", label: "Girlfriend" },
  { value: "fiance", label: "Fiancé / Fiancée" },
  { value: "spouse", label: "Husband / Wife" },
  { value: "other", label: "Prefer not to say" },
];

export const RELATIONSHIP_LENGTHS: Option[] = [
  { value: "lt1", label: "Under 1 year" },
  { value: "1to3", label: "1 to 3 years" },
  { value: "3to5", label: "3 to 5 years" },
  { value: "gt5", label: "More than 5 years" },
];

export const LIFE_STAGES: Option[] = [
  { value: "student", label: "Still studying", hint: "School, poly, uni, or NS" },
  { value: "new-worker", label: "Just started working", hint: "Under 5 years in" },
  { value: "established", label: "Working 5+ years", hint: "Steady career and savings" },
];

export const INTENTS: Option[] = [
  { value: "exploring", label: "Just checking the app out", hint: "Looking around for now" },
  { value: "planning", label: "Ready to start saving", hint: "For something big, together" },
];

export const GOALS: Option[] = [
  { value: "bto", label: "A BTO flat" },
  { value: "wedding", label: "Wedding" },
  { value: "renovation", label: "Renovation" },
  { value: "travel", label: "Travel" },
  { value: "emergency", label: "Emergency fund" },
  { value: "other", label: "Something else" },
];

export const TIMELINES: Option[] = [
  { value: "lt1", label: "Within a year" },
  { value: "1to3", label: "1 to 3 years" },
  { value: "3to5", label: "3 to 5 years" },
  { value: "gt5", label: "5+ years" },
  { value: "unsure", label: "Not sure yet" },
];

export const INCOME_PATTERNS: Option[] = [
  { value: "none", label: "No income yet", hint: "Allowance or part-time only" },
  { value: "fixed", label: "Fixed monthly salary" },
  { value: "variable", label: "It changes month to month", hint: "Freelance, commission, gig work" },
];

export const TRACKING_NOW: Option[] = [
  { value: "nothing", label: "We don't really track it" },
  { value: "chat", label: "Chat messages or notes" },
  { value: "sheet", label: "A spreadsheet" },
  { value: "bank", label: "Bank or other apps" },
];

export const CHALLENGES: Option[] = [
  { value: "communication", label: "We don't talk about money enough" },
  { value: "motivation", label: "Hard to stay motivated" },
  { value: "discipline", label: "Hard to stay disciplined" },
  { value: "scattered-info", label: "Too much scattered info online" },
  { value: "inconsistent-income", label: "Income isn't consistent" },
  { value: "allocation", label: "Not sure how to allocate our money" },
  { value: "split", label: "Unsure how to split fairly" },
  { value: "accountability", label: "No one keeps us accountable" },
  { value: "overspending", label: "Overspending on the day to day" },
  { value: "unsure-costs", label: "Don't know what things really cost" },
];

export const HEARD_FROM: Option[] = [
  { value: "friend", label: "A friend or my partner" },
  { value: "social", label: "Social media" },
  { value: "search", label: "Searching online" },
  { value: "resume", label: "A resume or portfolio" },
  { value: "other", label: "Somewhere else" },
];

export const STEP_TITLES = ["Your account", "About you", "Your plans", "Saving together"] as const;
export const LAST_STEP = STEP_TITLES.length - 1;

export const MIN_AGE = 16;
export const MAX_AGE = 99;

export interface SignupForm {
  name: string;
  email: string;
  password: string;
  age: string;
  role: string;
  relationshipLength: string;
  lifeStage: string;
  intent: string;
  goals: string[];
  timeline: string;
  income: string;
  tracking: string;
  challenges: string[];
  challengeNote: string;
  heardFrom: string;
  acknowledged: boolean;
}

export const emptySignup = (): SignupForm => ({
  name: "",
  email: "",
  password: "",
  age: "",
  role: "",
  relationshipLength: "",
  lifeStage: "",
  intent: "",
  goals: [],
  timeline: "",
  income: "",
  tracking: "",
  challenges: [],
  challengeNote: "",
  heardFrom: "",
  acknowledged: false,
});

/** Accepts text or a number: a `type="number"` input hands Vue a number, not a string. */
export const parseAge = (raw: string | number | null | undefined): number | null => {
  const s = String(raw ?? "").trim();
  if (!/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= MIN_AGE && n <= MAX_AGE ? n : null;
};

/** The first thing wrong with a step, in plain words, or null when the step is complete. */
export function validateStep(step: number, f: SignupForm): string | null {
  if (step === 0) {
    if (!f.name.trim()) return "Tell us your name.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return "Enter a valid email address.";
    if (f.password.length < 8) return "Use at least 8 characters for your password.";
  }
  if (step === 1) {
    if (parseAge(f.age) === null) return `Enter your age (${MIN_AGE} to ${MAX_AGE}).`;
    if (!f.role) return "Pick how you'd describe yourself in the relationship.";
    if (!f.relationshipLength) return "Tell us how long you've been together.";
    if (!f.lifeStage) return "Pick the stage of life you're in.";
  }
  if (step === 2) {
    if (!f.intent) return "Tell us what brings you here.";
    if (f.intent === "planning") {
      if (f.goals.length === 0) return "Pick at least one thing you're saving for.";
      if (!f.timeline) return "Pick roughly when you'd need the money.";
    }
    if (!f.income) return "Tell us how your income looks.";
  }
  if (step === 3) {
    if (!f.acknowledged) return "Please tick the box to confirm you understand.";
  }
  return null;
}

/** What gets stored on the account. Free text is trimmed and capped. */
export function toMetadata(f: SignupForm, now = new Date()) {
  return {
    display_name: f.name.trim(),
    onboarding: {
      age: parseAge(f.age),
      role: f.role,
      relationship_length: f.relationshipLength,
      life_stage: f.lifeStage,
      intent: f.intent,
      goals: f.intent === "planning" ? f.goals : [],
      timeline: f.intent === "planning" ? f.timeline : null,
      income: f.income,
      tracking_now: f.tracking || null,
      challenges: f.challenges,
      challenge_note: f.challengeNote.trim().slice(0, 300) || null,
      heard_from: f.heardFrom || null,
      completed_at: now.toISOString(),
    },
  };
}
