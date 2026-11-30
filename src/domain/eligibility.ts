/**
 * "What are we eligible for?" for one couple, one project and one flat type.
 * Pure functions (no Vue). The money rules live in bto.ts; this adds who the couple are
 * (citizenship, marriage status, children, parents) and which project they picked, and turns
 * all of it into a list of schemes and grants with a plain-words reason for each.
 * Estimates from public rules, not a substitute for the HDB Flat Eligibility (HFE) letter.
 */
import { HDB_LOAN_LTV, type DownpaymentScheme, HDB_LOAN_RATE, MSR, SCHEME_RATE, checkEligibility, maxLoanByMsr, monthlyRepayment, type Household } from "./bto";
import { FLAT_TYPE_LABEL, type BtoProject, type FlatTypeId } from "./bto-data";
import type { Cents } from "./money";

export type Citizenship = "sc-sc" | "sc-spr" | "sc-foreigner";
export type CoupleStatus = "married" | "engaged";
export type Children = "none" | "expecting" | "have";
export type Parents = "no" | "near" | "together";

/** Who the couple are, beyond ages, wages and first-timer status (those live on Household). */
export interface Particulars {
  citizenship: Citizenship;
  status: CoupleStatus;
  /** Owns private property, or sold it within the last 30 months. */
  ownsPrivate: boolean;
  children: Children;
  parents: Parents;
}

export const defaultParticulars = (): Particulars => ({ citizenship: "sc-sc", status: "engaged", ownsPrivate: false, children: "none", parents: "no" });

export type ItemStatus = "yes" | "check" | "no" | "info";
export type ItemGroup = "route" | "grant" | "loan" | "priority" | "notes";

export interface EligibilityItem {
  id: string;
  group: ItemGroup;
  title: string;
  status: ItemStatus;
  /** A money value to show big, when there is one. */
  amount?: Cents;
  /** A short value to show big instead, e.g. "2.5% at signing". */
  value?: string;
  detail: string;
}

export interface Affordability {
  price: Cents;
  loan: Cents;
  monthly: Cents;
  /** 30% of household income. */
  cap: Cents;
  ok: boolean;
  /** Dearest flat price the household can service at the 30% cap. */
  maxPrice: Cents;
}

export interface Assessment {
  canApply: boolean;
  /** The headline numbers other tabs reuse. */
  scheme: DownpaymentScheme;
  ehg: Cents;
  hdbLoan: boolean;
  blockers: string[];
  items: EligibilityItem[];
  affordability: Affordability;
}

export interface AssessInput {
  household: Household;
  particulars: Particulars;
  project: BtoProject;
  flatType: FlatTypeId;
  /** Dollars. */
  price: number;
  loanYears: number;
}

const money = (n: number) => `$${Math.round(n).toLocaleString("en-SG")}`;

export function assessEligibility(i: AssessInput): Assessment {
  const { household: h, particulars: p, project, flatType } = i;
  const core = checkEligibility(h);
  const blockers = [...core.blockers];
  const flatLabel = FLAT_TYPE_LABEL[flatType];
  const items: EligibilityItem[] = [];

  // ---- who can apply at all
  const engaged = p.status === "engaged";
  if (p.ownsPrivate) blockers.push("Owning private property, or selling it in the last 30 months, rules you out of a new BTO flat.");
  if (engaged && p.citizenship === "sc-foreigner")
    blockers.push("The Fiancé/Fiancée Scheme needs both of you to be citizens or PRs. You can apply once you are married, as a couple with a non-citizen spouse.");
  const canApply = blockers.length === 0;

  // ---- application route
  items.push(
    engaged
      ? {
          id: "ffs", group: "route", title: "Fiancé/Fiancée Scheme", status: canApply ? "yes" : "no",
          detail: "You apply as an engaged couple. You must register your marriage within 3 months of collecting the keys, so plan the wedding around that date.",
        }
      : {
          id: "public", group: "route", title: p.citizenship === "sc-foreigner" ? "Public Scheme (non-citizen spouse)" : "Public Scheme for married couples", status: canApply ? "yes" : "no",
          detail: p.citizenship === "sc-foreigner"
            ? "At least one of you is a citizen, and your spouse is not a citizen or PR. HDB handles this as a separate case, so confirm it in your HFE letter."
            : "You apply as a married couple, with at least one citizen.",
        },
  );

  // ---- grants
  const mixed = p.citizenship !== "sc-sc";
  if (core.ehg > 0) {
    items.push({
      id: "ehg", group: "grant", title: "Enhanced CPF Housing Grant", status: !canApply ? "no" : mixed ? "check" : "yes", amount: core.ehg,
      detail: `${core.ehgReason}${mixed ? " Households that are not both citizens can get a different amount, so treat this as the upper estimate." : ""} It is paid into your CPF and reduces what you pay at key collection.`,
    });
  } else {
    items.push({ id: "ehg", group: "grant", title: "Enhanced CPF Housing Grant", status: "no", detail: core.ehgReason });
  }
  items.push({
    id: "pgh", group: "grant", title: "Proximity Housing Grant", status: "info",
    detail: "For resale flats only, so it does not apply to a BTO flat. Worth knowing if you ever buy resale to live near your parents.",
  });

  // ---- downpayment and loan
  const rate = SCHEME_RATE[core.scheme];
  items.push({
    id: "sds", group: "loan", title: "Staggered downpayment", status: canApply && core.scheme !== "standard" ? "yes" : "no",
    value: `${+(rate * 100).toFixed(1)}% at signing`,
    detail: core.scheme === "standard" ? core.schemeReason : `${core.schemeReason} The rest of the 25% is due when you collect the keys.`,
  });
  const loanOk = core.hdbLoan && !p.ownsPrivate;
  items.push({
    id: "hdb-loan", group: "loan", title: "HDB housing loan", status: loanOk ? "yes" : "no",
    value: loanOk ? "Up to 75%" : "Bank loan",
    detail: core.hdbLoanReason + (loanOk ? " Ask HDB for a loan eligibility letter before you book." : ""),
  });

  // ---- priority schemes
  const firstTimerCouple = h.firstTimers === "both";
  if (p.children !== "none") {
    items.push({
      id: "pps", group: "priority", title: "Parenthood Priority Scheme",
      status: canApply && firstTimerCouple && !engaged ? "check" : "no",
      detail: !firstTimerCouple
        ? "This is for first-timer families, and at least one of you has owned a flat or used a housing grant before."
        : engaged
          ? "This is for married first-timer families with a child, or one on the way. You would qualify once you are married."
          : "First-timer married couples with a child under 18, or one on the way, get priority in a share of the flats. HDB checks this when you apply.",
    });
  }
  if (p.parents !== "no") {
    const together = p.parents === "together";
    const has3Gen = project.flats.some((f) => f.type === "3GEN");
    items.push({
      id: "mcps", group: "priority", title: together ? "Multi-Generation Priority Scheme" : "Married Child Priority Scheme",
      status: canApply ? "check" : "no",
      detail: together
        ? `For couples who will live with their parents. ${flatType === "3GEN" ? "Your 3Gen flat is made for this." : has3Gen ? `${project.name} also offers 3Gen flats, which are made for this.` : `${project.name} has no 3Gen flats, so look at other projects if living together is the plan.`}`
        : "For couples who will live near their parents. Your parents must be Singapore citizens living in an HDB flat in or near this town, and HDB confirms the distance when you apply.",
    });
  }

  // ---- worth knowing about this project and flat
  items.push(
    project.classification === "Standard"
      ? { id: "class", group: "notes", title: "Standard flat", status: "info", detail: "5-year minimum occupation period, then you can sell or rent it out freely." }
      : {
          id: "class", group: "notes", title: `${project.classification} flat`, status: "info",
          detail: `${project.name} is a ${project.classification} project. You must live in it for 10 years before selling, part of the profit goes back to HDB on resale, and you cannot rent out the whole flat.`,
        },
  );
  if (flatType === "2R40" || flatType === "2R48") {
    items.push({ id: "2room", group: "notes", title: "2-room Flexi", status: "info", detail: "Open to couples as well as singles. The lease can be shorter than 99 years if you choose, which lowers the price." });
  }
  if (h.firstTimers !== "both") {
    items.push({
      id: "second", group: "notes", title: "Second-timer household", status: "info",
      detail: "If you still own a flat, you will need to sell it within 6 months of collecting the keys. First-timer couples also get a separate share of flats and better ballot chances.",
    });
  }

  // ---- can you afford this flat
  const price: Cents = Math.round(i.price * 100);
  const grantToLoan = Math.max(core.ehg - Math.round(price * (1 - HDB_LOAN_LTV)), 0);
  const loan = Math.max(Math.round(price * HDB_LOAN_LTV) - grantToLoan, 0);
  const monthly = monthlyRepayment(loan, i.loanYears, HDB_LOAN_RATE);
  const cap = Math.round(h.monthlyIncome * MSR * 100);
  const maxLoan = maxLoanByMsr(h.monthlyIncome, i.loanYears);
  const affordability: Affordability = { price, loan, monthly, cap, ok: monthly <= cap, maxPrice: Math.round(maxLoan / HDB_LOAN_LTV) };
  items.push({
    id: "afford", group: "loan", title: `Repayments on this ${flatLabel}`, status: monthly <= cap ? "yes" : "check", amount: monthly,
    detail: monthly <= cap
      ? `About ${money(monthly / 100)}/month over ${i.loanYears} years, within the ${MSR * 100}% cap of ${money(cap / 100)} on your income.`
      : `About ${money(monthly / 100)}/month, above the ${MSR * 100}% cap of ${money(cap / 100)}. HDB may not let you borrow this much, so look at a cheaper flat or a longer loan.`,
  });

  return { canApply, scheme: core.scheme, ehg: core.ehg, hdbLoan: loanOk, blockers, items, affordability };
}

/** What gets saved when the couple carries their result on to Finances. */
export interface SavedEligibility {
  projectId: string;
  flatType: FlatTypeId;
  savedAt: string;
  canApply: boolean;
  scheme: DownpaymentScheme;
  ehg: Cents;
  hdbLoan: boolean;
  /** Titles of the schemes and grants they qualify for (or likely qualify for, to confirm). */
  qualified: { title: string; likely: boolean }[];
}

export function saveEligibility(a: Assessment, projectId: string, flatType: FlatTypeId, now = new Date()): SavedEligibility {
  return {
    projectId, flatType, savedAt: now.toISOString(), canApply: a.canApply, scheme: a.scheme, ehg: a.ehg, hdbLoan: a.hdbLoan,
    qualified: a.canApply ? a.items.filter((x) => (x.status === "yes" || x.status === "check") && x.id !== "afford").map((x) => ({ title: x.title, likely: x.status === "check" })) : [],
  };
}
