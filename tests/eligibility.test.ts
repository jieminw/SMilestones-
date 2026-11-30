import { describe, expect, it } from "vitest";
import { assessEligibility, defaultParticulars, saveEligibility, type AssessInput } from "../src/domain/eligibility";
import { getProject } from "../src/domain/bto-data";
import { dollars } from "../src/domain/money";

const base = (over: Partial<AssessInput> = {}): AssessInput => ({
  household: { ageA: 27, ageB: 28, firstTimers: "both", monthlyIncome: 7_500 },
  particulars: defaultParticulars(),
  project: getProject("tampines-bliss")!,
  flatType: "4R",
  price: 540_000,
  loanYears: 25,
  ...over,
});
const item = (a: ReturnType<typeof assessEligibility>, id: string) => a.items.find((x) => x.id === id);

describe("assessEligibility", () => {
  it("an engaged young first-timer couple can apply, with grant, 2.5% and an HDB loan", () => {
    const a = assessEligibility(base());
    expect(a.canApply).toBe(true);
    expect(item(a, "ffs")?.status).toBe("yes");
    expect(item(a, "ehg")).toMatchObject({ status: "yes", amount: dollars(25_000) });
    expect(item(a, "sds")?.value).toBe("2.5% at signing");
    expect(item(a, "hdb-loan")?.status).toBe("yes");
  });

  it("married couples use the Public Scheme, not the Fiancé/Fiancée Scheme", () => {
    const a = assessEligibility(base({ particulars: { ...defaultParticulars(), status: "married" } }));
    expect(item(a, "public")?.status).toBe("yes");
    expect(item(a, "ffs")).toBeUndefined();
  });

  it("blocks private property owners and an engaged couple with a non-citizen", () => {
    const owner = assessEligibility(base({ particulars: { ...defaultParticulars(), ownsPrivate: true } }));
    expect(owner.canApply).toBe(false);
    expect(owner.blockers.join(" ")).toMatch(/private property/);
    const foreign = assessEligibility(base({ particulars: { ...defaultParticulars(), citizenship: "sc-foreigner" } }));
    expect(foreign.canApply).toBe(false);
  });

  it("uses the $16,000 income ceiling", () => {
    expect(assessEligibility(base({ household: { ageA: 30, ageB: 30, firstTimers: "both", monthlyIncome: 15_500 } })).canApply).toBe(true);
    expect(assessEligibility(base({ household: { ageA: 30, ageB: 30, firstTimers: "both", monthlyIncome: 16_500 } })).canApply).toBe(false);
  });

  it("marks the grant as an estimate for mixed-citizen couples", () => {
    const a = assessEligibility(base({ particulars: { ...defaultParticulars(), citizenship: "sc-spr" } }));
    expect(item(a, "ehg")?.status).toBe("check");
  });

  it("offers the parenthood scheme only to first-timer families with children, once married", () => {
    const kids = { ...defaultParticulars(), children: "have" as const };
    expect(item(assessEligibility(base({ particulars: kids })), "pps")?.status).toBe("no");
    expect(item(assessEligibility(base({ particulars: { ...kids, status: "married" } })), "pps")?.status).toBe("check");
    expect(item(assessEligibility(base()), "pps")).toBeUndefined();
  });

  it("describes Plus and Prime resale restrictions for the chosen project", () => {
    const a = assessEligibility(base({ project: getProject("lakeview-cascadia")!, flatType: "4R", price: 640_000 }));
    expect(item(a, "class")?.detail).toMatch(/10 years/);
  });

  it("flags repayments above the 30% cap", () => {
    const a = assessEligibility(base({ household: { ageA: 27, ageB: 28, firstTimers: "both", monthlyIncome: 4_000 }, price: 740_000 }));
    expect(a.affordability.ok).toBe(false);
    expect(item(a, "afford")?.status).toBe("check");
  });
});

describe("saveEligibility", () => {
  it("keeps what the couple qualified for and the numbers Finances needs", () => {
    const a = assessEligibility(base());
    const s = saveEligibility(a, "tampines-bliss", "4R", new Date("2026-12-01T00:00:00Z"));
    expect(s).toMatchObject({ projectId: "tampines-bliss", flatType: "4R", canApply: true, scheme: "sds-young", ehg: dollars(25_000), hdbLoan: true });
    expect(s.qualified.map((q) => q.title)).toEqual(expect.arrayContaining(["Fiancé/Fiancée Scheme", "Enhanced CPF Housing Grant", "HDB housing loan"]));
    expect(s.qualified.some((q) => q.title.startsWith("Repayments"))).toBe(false);
  });

  it("saves nothing as qualified when something blocks the application", () => {
    const a = assessEligibility(base({ particulars: { ...defaultParticulars(), ownsPrivate: true } }));
    expect(saveEligibility(a, "tampines-bliss", "4R").qualified).toEqual([]);
  });
});
