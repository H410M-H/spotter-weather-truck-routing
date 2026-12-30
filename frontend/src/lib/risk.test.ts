import { describe, expect, it } from "vitest";

import { heatColor } from "../components/MapView";
import { formatDuration, formatHourOffset, levelFor, rankRoutes } from "./risk";

describe("levelFor (must match backend thresholds)", () => {
  it("maps boundary scores", () => {
    expect(levelFor(0)).toBe("low");
    expect(levelFor(34.9)).toBe("low");
    expect(levelFor(35)).toBe("moderate");
    expect(levelFor(60)).toBe("high");
    expect(levelFor(80)).toBe("severe");
    expect(levelFor(100)).toBe("severe");
  });
});

describe("formatting", () => {
  it("formats forecast offsets", () => {
    expect(formatHourOffset(0)).toBe("Now");
    expect(formatHourOffset(6)).toBe("+6h");
    expect(formatHourOffset(24)).toBe("+1d");
    expect(formatHourOffset(30)).toBe("+1d 6h");
    expect(formatHourOffset(48)).toBe("+2d");
  });

  it("formats durations", () => {
    expect(formatDuration(14.5)).toBe("14h 30m");
    expect(formatDuration(12)).toBe("12h");
    expect(formatDuration(0.5)).toBe("30m");
  });
});

describe("rankRoutes", () => {
  it("sorts safest first without mutating input", () => {
    const input = [
      { slug: "b", summary: { risk_score: 55 } },
      { slug: "a", summary: { risk_score: 20 } },
      { slug: "c", summary: { risk_score: 80 } },
    ];
    expect(rankRoutes(input).map((r) => r.slug)).toEqual(["a", "b", "c"]);
    expect(input.map((r) => r.slug)).toEqual(["b", "a", "c"]);
  });
});

describe("heatColor ramp", () => {
  it("goes green to red as intensity rises", () => {
    const [rLow, gLow] = heatColor(0);
    const [rHigh, gHigh] = heatColor(1);
    expect(gLow).toBeGreaterThan(rLow); // green dominant when safe
    expect(rHigh).toBeGreaterThan(gHigh); // red dominant when severe
  });
});
