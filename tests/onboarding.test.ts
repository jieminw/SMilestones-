import { describe, expect, it } from "vitest";
import { emptySignup, parseAge, toMetadata, validateStep } from "../src/lib/onboarding";

const filled = () => ({
  ...emptySignup(),
  name: " Mei ",
  email: "mei@example.com",
  password: "longenough1",
  age: "24",
  role: "girlfriend",
  relationshipLength: "1to3",
  lifeStage: "new-worker",
  intent: "planning",
  goals: ["bto", "wedding"],
  timeline: "1to3",
  income: "fixed",
  challenges: ["communication", "split"],
  acknowledged: true,
});

describe("sign-up steps", () => {
  it("accepts a complete form at every step", () => {
    for (let s = 0; s <= 3; s++) expect(validateStep(s, filled())).toBeNull();
  });

  it("checks the account basics", () => {
    expect(validateStep(0, { ...filled(), name: "  " })).toMatch(/name/i);
    expect(validateStep(0, { ...filled(), email: "not-an-email" })).toMatch(/email/i);
    expect(validateStep(0, { ...filled(), password: "short" })).toMatch(/8 characters/);
  });

  it("only accepts a sensible age", () => {
    expect(parseAge("24")).toBe(24);
    for (const bad of ["", "15", "100", "abc", "24.5", "-3"]) expect(parseAge(bad)).toBeNull();
    expect(validateStep(1, { ...filled(), age: "15" })).toMatch(/age/i);
  });

  it("handles the number a number input produces, and an emptied box", () => {
    // Vue's v-model on <input type="number"> gives a number, or "" when cleared
    expect(parseAge(20 as unknown as string)).toBe(20);
    expect(validateStep(1, { ...filled(), age: 20 as unknown as string })).toBeNull();
    expect(parseAge(null)).toBeNull();
    expect(parseAge(undefined)).toBeNull();
  });

  it("needs a role, how long together, and a life stage", () => {
    expect(validateStep(1, { ...filled(), role: "" })).toBeTruthy();
    expect(validateStep(1, { ...filled(), relationshipLength: "" })).toBeTruthy();
    expect(validateStep(1, { ...filled(), lifeStage: "" })).toBeTruthy();
  });

  it("asks for goals and timing only when planning to save", () => {
    expect(validateStep(2, { ...filled(), goals: [] })).toMatch(/saving for/);
    expect(validateStep(2, { ...filled(), timeline: "" })).toMatch(/when/);
    const browsing = { ...filled(), intent: "exploring", goals: [], timeline: "" };
    expect(validateStep(2, browsing)).toBeNull();
  });

  it("requires the estimates acknowledgement on the last step, but not the challenges", () => {
    expect(validateStep(3, { ...filled(), acknowledged: false })).toBeTruthy();
    expect(validateStep(3, { ...filled(), challenges: [] })).toBeNull();
  });
});

describe("what is saved on the account", () => {
  const at = new Date("2026-11-17T00:00:00Z");

  it("trims the name and keeps the answers", () => {
    const m = toMetadata(filled(), at);
    expect(m.display_name).toBe("Mei");
    expect(m.onboarding).toMatchObject({ age: 24, role: "girlfriend", life_stage: "new-worker", goals: ["bto", "wedding"], challenges: ["communication", "split"], completed_at: at.toISOString() });
  });

  it("drops goals and timing for someone just browsing", () => {
    const m = toMetadata({ ...filled(), intent: "exploring" }, at);
    expect(m.onboarding.goals).toEqual([]);
    expect(m.onboarding.timeline).toBeNull();
  });

  it("caps the free-text note and never stores the password or email in the answers", () => {
    const m = toMetadata({ ...filled(), challengeNote: "x".repeat(500) }, at);
    expect(m.onboarding.challenge_note).toHaveLength(300);
    expect(JSON.stringify(m)).not.toContain("longenough1");
    expect(JSON.stringify(m)).not.toContain("mei@example.com");
  });
});
