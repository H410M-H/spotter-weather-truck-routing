import type { RiskLevel } from "./types";

export const LEVEL_COLORS: Record<RiskLevel, string> = {
  low: "#22c55e",
  moderate: "#f59e0b",
  high: "#f97316",
  severe: "#ef4444",
};

export const ROUTE_COLORS = ["#38bdf8", "#a78bfa", "#34d399"];

/** Must match backend routing/services/risk.py level_for(). */
export function levelFor(score: number): RiskLevel {
  if (score < 35) return "low";
  if (score < 60) return "moderate";
  if (score < 80) return "high";
  return "severe";
}

export function formatHourOffset(hour: number): string {
  if (hour === 0) return "Now";
  if (hour < 24) return `+${hour}h`;
  const days = Math.floor(hour / 24);
  const rest = hour % 24;
  return rest === 0 ? `+${days}d` : `+${days}d ${rest}h`;
}

export function formatDuration(hours: number): string {
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  if (minutes === 0) return `${whole}h`;
  if (whole === 0) return `${minutes}m`;
  return `${whole}h ${minutes}m`;
}

/** Rank safest-first without mutating the input. */
export function rankRoutes<T extends { summary: { risk_score: number } }>(routes: T[]): T[] {
  return [...routes].sort((a, b) => a.summary.risk_score - b.summary.risk_score);
}
