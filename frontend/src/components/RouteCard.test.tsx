import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Route } from "../lib/types";
import RouteCard from "./RouteCard";

const route: Route = {
  id: 1,
  slug: "chicago-dallas",
  name: "Chicago → Dallas",
  origin: "Chicago, IL",
  destination: "Dallas, TX",
  highway: "I-55 / I-35",
  distance_miles: 967,
  base_duration_hours: 14.5,
  cargo_note: "",
  checkpoint_count: 8,
  summary: {
    risk_score: 43,
    mean_score: 38,
    peak_score: 72,
    level: "moderate",
    estimated_delay_hours: 0.7,
    estimated_duration_hours: 15.2,
    recommendation: "Depart with caution — brief driver on flagged checkpoints",
  },
  worst_checkpoint: { name: "Tulsa", state: "OK", score: 72, level: "high", condition: "Rain" },
};

describe("RouteCard", () => {
  it("shows score, delay, worst checkpoint and recommendation", () => {
    render(
      <RouteCard
        route={route}
        color="#38bdf8"
        rank={1}
        selected
        recommended
        withinTolerance
        onSelect={() => {}}
      />,
    );
    expect(screen.getByText("Chicago → Dallas")).toBeInTheDocument();
    expect(screen.getByText("Safest now")).toBeInTheDocument();
    expect(screen.getByText(/Tulsa, OK/)).toBeInTheDocument();
    expect(screen.getByText(/Depart with caution/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Risk score 43, moderate/)).toBeInTheDocument();
  });

  it("flags over-tolerance and fires onSelect", () => {
    const onSelect = vi.fn();
    render(
      <RouteCard
        route={route}
        color="#38bdf8"
        rank={2}
        selected={false}
        recommended={false}
        withinTolerance={false}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText("Over tolerance")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button"));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
