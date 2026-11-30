import { afterAll, describe, expect, it } from "vitest";
import { createDemoState } from "../src/data/seed";

// The demo is built from the visitor's clock. Around midnight at the start of a month, local time and UTC
// disagree on which month it is, and the demo used to crash then (blank landing page for 8 hours in Singapore).
const tz = process.env.TZ;
afterAll(() => {
  if (tz === undefined) delete process.env.TZ;
  else process.env.TZ = tz;
});

describe("demo data", () => {
  it.each([
    ["Asia/Singapore", "2026-11-30T16:30:00Z"], // 00:30 on 1 Dec in Singapore, still 30 Nov in UTC
    ["Asia/Singapore", "2026-12-01T03:00:00Z"],
    ["America/Los_Angeles", "2026-12-01T03:00:00Z"], // 19:00 on 30 Nov in Los Angeles
    ["UTC", "2026-12-01T00:00:00Z"],
    ["Asia/Singapore", "2027-02-28T17:00:00Z"],
  ])("builds without error in %s at %s", (zone, at) => {
    process.env.TZ = zone;
    const s = createDemoState(new Date(at));
    expect(s.pots.length).toBeGreaterThanOrEqual(3);
    expect(s.covers.length).toBe(1);
  });
});
