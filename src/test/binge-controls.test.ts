import { describe, expect, it } from "vitest";
import { shouldCheckBinge, sleepExpired, SLEEP_CHOICES } from "@/lib/binge-controls";
import { normalizePreferences } from "@/lib/preferences";
describe("Binge and sleep rules", () => {
  it("checks after three unattended episodes, not two", () => { expect(shouldCheckBinge(2, true)).toBe(false); expect(shouldCheckBinge(3, true)).toBe(true); });
  it("honors disabled binge checks", () => { expect(shouldCheckBinge(3, false)).toBe(false); expect(normalizePreferences({ bingeChecks: false }).bingeChecks).toBe(false); });
  it("offers 15, 30, 45 and 60 minute sleep timers", () => { expect([...SLEEP_CHOICES]).toEqual([15, 30, 45, 60]); });
  it("stops at the sleep deadline, not before", () => { expect(sleepExpired(60000, 59999)).toBe(false); expect(sleepExpired(60000, 60000)).toBe(true); expect(sleepExpired(null, 60000)).toBe(false); });
  it("keeps ambient glow optional", () => { expect(normalizePreferences(null).ambientGlow).toBe(false); expect(normalizePreferences({ ambientGlow: true }).ambientGlow).toBe(true); });
});
