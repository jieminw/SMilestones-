import { afterAll, describe, expect, it } from "vitest";
import { addMonths, localTodayISO, todayISO } from "../src/domain/dates";

const tz = process.env.TZ;
afterAll(() => {
  if (tz === undefined) delete process.env.TZ;
  else process.env.TZ = tz;
});

describe("planning dates follow the device's calendar", () => {
  it("is 1 Dec in Singapore at 00:30, while UTC (used for ledger entries) is still 30 Nov", () => {
    process.env.TZ = "Asia/Singapore";
    const at = new Date("2026-11-30T16:30:00Z");
    expect(todayISO(at)).toBe("2026-11-30");
    expect(localTodayISO(at)).toBe("2026-12-01");
    // so "ready in 1 year" reads Dec 2027, not Nov 2027
    expect(addMonths(localTodayISO(at), 12)).toBe("2027-12-01");
  });
});
