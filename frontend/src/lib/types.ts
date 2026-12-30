export type RiskLevel = "low" | "moderate" | "high" | "severe";

export interface RiskFactor {
  key: string;
  label: string;
  points: number;
}

export interface Weather {
  condition: string;
  temperature_f: number;
  wind_mph: number;
  gust_mph: number;
  precipitation_mm_h: number;
  visibility_miles: number;
}

export interface Checkpoint {
  id: number;
  sequence: number;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  mile_marker: number;
  elevation_ft: number;
  weather: Weather;
  risk: { score: number; level: RiskLevel; factors: RiskFactor[] };
}

export interface RouteSummary {
  risk_score: number;
  mean_score: number;
  peak_score: number;
  level: RiskLevel;
  estimated_delay_hours: number;
  estimated_duration_hours: number;
  recommendation: string;
}

export interface Route {
  id: number;
  slug: string;
  name: string;
  origin: string;
  destination: string;
  highway: string;
  distance_miles: number;
  base_duration_hours: number;
  cargo_note: string;
  checkpoint_count: number;
  summary: RouteSummary;
  worst_checkpoint: {
    name: string;
    state: string;
    score: number;
    level: RiskLevel;
    condition: string;
  };
  checkpoints?: Checkpoint[];
  within_tolerance?: boolean;
}

export interface RoutesResponse {
  hour_offset: number;
  forecast_time: string;
  weather_source: string;
  routes: Route[];
}

export interface HeatPoint {
  latitude: number;
  longitude: number;
  intensity: number;
  score: number;
  level: RiskLevel;
  route_slug: string;
  checkpoint: string;
}

export interface BestWindow {
  route_slug: string;
  best: {
    hour_offset: number;
    forecast_time: string;
    risk_score: number;
    level: RiskLevel;
    estimated_delay_hours: number;
  };
  windows: Array<{
    hour_offset: number;
    risk_score: number;
    level: RiskLevel;
    estimated_delay_hours: number;
  }>;
}
