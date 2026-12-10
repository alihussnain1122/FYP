import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearUsabilityEvents,
  exportUsabilityEvents,
  isUsabilityStudyEnabled,
  recordUsabilityScreen,
  setUsabilityStudyEnabled,
} from "@/lib/usability/local-study";

describe("local usability study mode", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(Date, "now").mockReturnValue(1_000);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is off by default and records nothing until explicit opt-in", () => {
    expect(isUsabilityStudyEnabled()).toBe(false);
    recordUsabilityScreen("home");
    expect(exportUsabilityEvents()).toContain('"events": []');
  });

  it("stores only whitelisted screen names and elapsed time locally", () => {
    setUsabilityStudyEnabled(true);
    vi.mocked(Date.now).mockReturnValue(2_500);
    recordUsabilityScreen("review");
    const exported = exportUsabilityEvents();
    expect(exported).toContain('"screen": "review"');
    expect(exported).toContain('"elapsed_ms": 1500');
    expect(exported).not.toContain("prescriptionId");
    expect(exported).not.toContain("medicine");
  });

  it("clears local study data when the user opts out", () => {
    setUsabilityStudyEnabled(true);
    recordUsabilityScreen("profile");
    setUsabilityStudyEnabled(false);
    expect(isUsabilityStudyEnabled()).toBe(false);
    expect(exportUsabilityEvents()).toContain('"events": []');
  });

  it("clears collected events while keeping an enabled session active", () => {
    setUsabilityStudyEnabled(true);
    recordUsabilityScreen("home");
    clearUsabilityEvents();
    expect(isUsabilityStudyEnabled()).toBe(true);
    expect(exportUsabilityEvents()).toContain('"elapsed_ms": 0');
    expect(exportUsabilityEvents()).not.toContain('"screen": "home"');
  });
});
