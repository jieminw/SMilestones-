import type { CoupleState } from "@/domain/types";
import type { FlatTypeId } from "@/domain/bto-data";
import { getProject, BTO_PROJECTS } from "@/domain/bto-data";
import { buildBtoPlan, checkEligibility, type DownpaymentScheme, type Household } from "@/domain/bto";
import { addMonths, localTodayISO, monthsBetween } from "@/domain/dates";
import { projectCoupleOa } from "@/domain/cpf";
import { dollars } from "@/domain/money";
import { defaultParticulars, type Particulars, type SavedEligibility } from "@/domain/eligibility";

/** What the couple is exploring in the BTO Navigator. Persisted per browser. */
export interface BtoDraft {
  projectId: string;
  flatType: FlatTypeId;
  price: number; // dollars
  household: Household;
  /** Citizenship, marriage status, children and parents, for the eligibility check. */
  particulars: Particulars;
  /** True once the couple pressed "Check eligibility", so the results show instead of the form. */
  eligibilityDone: boolean;
  /** The schemes and grants the couple qualified for, saved when they moved on to Finances. */
  savedEligibility: SavedEligibility | null;
  /** Each partner's gross monthly wage, dollars. Their sum is the household income used for grants. */
  wageA: number;
  wageB: number;
  /** Each partner's current CPF OA balance, dollars. */
  oaA: number;
  oaB: number;
  /** Project future OA contributions up to each stage's due date (on by default). */
  includeFutureCpf: boolean;
  bookingDate: string;
  leaseMonths: number;
  keysDate: string | null; // null = booking + project waiting time
  loanYears: number;
  scheme: DownpaymentScheme | "auto";
}

// v2: older drafts were pre-filled with demo numbers, so they are left behind.
export const DRAFT_KEY = "smilestones-bto-draft-v3";

/**
 * A blank slate: ages, wages and CPF start empty so the couple types in their own numbers.
 * Nothing is copied from the demo couple's profiles. (The argument is kept so callers need not change.)
 */
export function defaultDraft(_s?: CoupleState | null): BtoDraft {
  const p = BTO_PROJECTS[0];
  const f = p.flats.find((x) => x.type === "4R")!;
  return {
    // "" = not chosen yet. The eligibility form asks for it; other screens fall back to the first project until then.
    projectId: "",
    flatType: "4R",
    price: Math.round((f.minPrice + f.maxPrice) / 2 / 1000) * 1000,
    household: { ageA: 0, ageB: 0, firstTimers: "both", monthlyIncome: 0 },
    particulars: defaultParticulars(),
    eligibilityDone: false,
    savedEligibility: null,
    wageA: 0,
    wageB: 0,
    oaA: 0,
    oaB: 0,
    includeFutureCpf: true,
    bookingDate: addMonths(localTodayISO(), 2),
    leaseMonths: 6,
    keysDate: null,
    loanYears: 25,
    scheme: "auto",
  };
}

export const cpfBalance = (d: Pick<BtoDraft, "oaA" | "oaB">) => d.oaA + d.oaB;

export function resolveDraft(d: BtoDraft) {
  const project = getProject(d.projectId) ?? BTO_PROJECTS[0];
  const flat = project.flats.find((f) => f.type === d.flatType) ?? project.flats[project.flats.length - 1];
  const price = Math.min(Math.max(d.price, flat.minPrice), flat.maxPrice);
  const eligibility = checkEligibility(d.household);
  const scheme = d.scheme === "auto" ? eligibility.scheme : d.scheme;
  const leaseDate = addMonths(d.bookingDate, d.leaseMonths);
  const keysDate = d.keysDate ?? addMonths(d.bookingDate, project.waitingMonths);
  const people = [
    { balance: dollars(d.oaA), monthlyWage: d.wageA, age: d.household.ageA || 30 },
    { balance: dollars(d.oaB), monthlyWage: d.wageB, age: d.household.ageB || 30 },
  ];
  const today = localTodayISO();
  const oaAt = d.includeFutureCpf ? (iso: string) => projectCoupleOa(people, Math.max(monthsBetween(today, iso), 0)) : undefined;
  const plan = buildBtoPlan({
    price: dollars(price), flatType: flat.type, scheme, ehg: eligibility.ehg, cpfOa: dollars(cpfBalance(d)), oaAt,
    bookingDate: d.bookingDate, leaseDate, keysDate, loanYears: d.loanYears,
  });
  const oaAtKeys = oaAt ? oaAt(keysDate) : dollars(cpfBalance(d));
  return { project, flat, price, eligibility, scheme, leaseDate, keysDate, plan, oaAtKeys };
}
