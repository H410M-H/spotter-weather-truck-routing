import type { BestWindow, HeatPoint, Route, RoutesResponse } from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "";

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${BASE}${path}`, { signal });
  if (!response.ok) {
    throw new Error(`API ${path} failed with ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchRoutes(hour: number, signal?: AbortSignal): Promise<RoutesResponse> {
  return getJson(`/api/routes/?hour=${hour}`, signal);
}

export async function fetchRouteDetail(
  slug: string,
  hour: number,
  signal?: AbortSignal,
): Promise<Route> {
  const data = await getJson<{ route: Route }>(`/api/routes/${slug}/?hour=${hour}`, signal);
  return data.route;
}

export async function fetchHeatmap(hour: number, signal?: AbortSignal): Promise<HeatPoint[]> {
  const data = await getJson<{ points: HeatPoint[] }>(`/api/heatmap/?hour=${hour}`, signal);
  return data.points;
}

export function fetchBestWindow(slug: string, signal?: AbortSignal): Promise<BestWindow> {
  return getJson(`/api/routes/${slug}/best-window/`, signal);
}

export async function compareRoutes(
  hour: number,
  riskTolerance: number,
  signal?: AbortSignal,
): Promise<{ recommended_slug: string; routes: Route[] }> {
  const response = await fetch(`${BASE}/api/compare/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hour, risk_tolerance: riskTolerance }),
    signal,
  });
  if (!response.ok) throw new Error(`API /api/compare/ failed with ${response.status}`);
  return response.json();
}
