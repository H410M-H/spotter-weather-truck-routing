import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import CheckpointPanel from "./components/CheckpointPanel";
import MapView from "./components/MapView";
import RouteCard from "./components/RouteCard";
import { fetchBestWindow, fetchHeatmap, fetchRouteDetail, fetchRoutes } from "./lib/api";
import { LEVEL_COLORS, ROUTE_COLORS, formatHourOffset, rankRoutes } from "./lib/risk";
import type { BestWindow, Checkpoint, HeatPoint, Route } from "./lib/types";

export default function App() {
  const [hour, setHour] = useState(12);
  const [playing, setPlaying] = useState(false);
  const [tolerance, setTolerance] = useState(50);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [details, setDetails] = useState<Record<string, Route>>({});
  const [heatPoints, setHeatPoints] = useState<HeatPoint[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<Checkpoint | null>(null);
  const [bestWindow, setBestWindow] = useState<BestWindow | null>(null);
  const [weatherSource, setWeatherSource] = useState("simulated");
  const [forecastTime, setForecastTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (targetHour: number) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const [list, heat] = await Promise.all([
        fetchRoutes(targetHour, controller.signal),
        fetchHeatmap(targetHour, controller.signal),
      ]);
      const detailList = await Promise.all(
        list.routes.map((r) => fetchRouteDetail(r.slug, targetHour, controller.signal)),
      );
      setRoutes(list.routes);
      setDetails(Object.fromEntries(detailList.map((r) => [r.slug, r])));
      setHeatPoints(heat);
      setWeatherSource(list.weather_source);
      setForecastTime(list.forecast_time);
      setSelectedSlug((prev) =>
        list.routes.some((r) => r.slug === prev) ? prev : rankRoutes(list.routes)[0]?.slug ?? "",
      );
      setError(null);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(
          "Could not reach the Django API. Start it with: cd backend && python manage.py runserver",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(hour);
  }, [hour, load]);

  // Play: advance the forecast slider so the storm cell visibly travels.
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setHour((h) => (h >= 48 ? 0 : h + 2)), 900);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (!selectedSlug) return;
    const controller = new AbortController();
    fetchBestWindow(selectedSlug, controller.signal)
      .then(setBestWindow)
      .catch(() => setBestWindow(null));
    return () => controller.abort();
  }, [selectedSlug]);

  const ranked = useMemo(() => rankRoutes(routes), [routes]);
  const selectedRoute = details[selectedSlug];
  const mapRoutes = useMemo(
    () => routes.map((r) => details[r.slug]).filter(Boolean) as Route[],
    [routes, details],
  );

  const handleSelectCheckpoint = useCallback((slug: string, checkpoint: Checkpoint) => {
    setSelectedSlug(slug);
    setSelectedCheckpoint(checkpoint);
  }, []);

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>🚛 Spotter — Weather-Aware Truck Routing</h1>
          <p>
            Three freight lanes scored checkpoint-by-checkpoint against forecast weather.
            Drag the time slider and watch the storm cell — and the safest lane — move.
          </p>
        </div>
        <div className="source-chip" title="Weather data source">
          {weatherSource === "simulated" ? "Simulated weather (deterministic demo)" : "Live: Open-Meteo"}
          {forecastTime && (
            <span>
              {" · "}
              {new Date(forecastTime).toLocaleString(undefined, {
                weekday: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>
      </header>

      <section className="controls" aria-label="Forecast controls">
        <div className="control control-wide">
          <label htmlFor="hour-slider">
            Forecast time: <strong>{formatHourOffset(hour)}</strong>
            {hour > 0 && <span className="muted"> from now</span>}
          </label>
          <div className="slider-row">
            <button
              type="button"
              className="play-button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause forecast animation" : "Play forecast animation"}
            >
              {playing ? "⏸" : "▶"}
            </button>
            <input
              id="hour-slider"
              type="range"
              min={0}
              max={48}
              step={2}
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
            />
            <span className="muted">+48h</span>
          </div>
        </div>

        <div className="control">
          <label htmlFor="tolerance-slider">
            Risk tolerance: <strong>{tolerance}</strong>
          </label>
          <input
            id="tolerance-slider"
            type="range"
            min={10}
            max={90}
            step={5}
            value={tolerance}
            onChange={(e) => setTolerance(Number(e.target.value))}
          />
        </div>

        <label className="toggle">
          <input
            type="checkbox"
            checked={showHeatmap}
            onChange={(e) => setShowHeatmap(e.target.checked)}
          />
          Risk heatmap
        </label>

        <div className="legend" aria-label="Risk legend">
          {(Object.keys(LEVEL_COLORS) as Array<keyof typeof LEVEL_COLORS>).map((level) => (
            <span key={level}>
              <span className="dot" style={{ background: LEVEL_COLORS[level] }} /> {level}
            </span>
          ))}
        </div>
      </section>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {loading && !routes.length && <p className="muted">Loading lanes…</p>}

      <main className="layout">
        <div className="map-column">
          <MapView
            routes={mapRoutes}
            heatPoints={heatPoints}
            selectedSlug={selectedSlug}
            showHeatmap={showHeatmap}
            onSelectCheckpoint={handleSelectCheckpoint}
          />
          {bestWindow && selectedRoute && (
            <section className="panel best-window" aria-label="Best departure window">
              <h2>🕐 Best departure window — {selectedRoute.name}</h2>
              <p>
                Leave <strong>{formatHourOffset(bestWindow.best.hour_offset)}</strong> for the
                lowest risk in the next 48h:{" "}
                <strong style={{ color: LEVEL_COLORS[bestWindow.best.level] }}>
                  {bestWindow.best.risk_score} ({bestWindow.best.level})
                </strong>
                {bestWindow.best.estimated_delay_hours > 0 &&
                  `, ~${bestWindow.best.estimated_delay_hours}h weather delay`}
                .
              </p>
              <div className="window-strip" aria-hidden="true">
                {bestWindow.windows.map((w) => (
                  <span
                    key={w.hour_offset}
                    title={`+${w.hour_offset}h risk ${w.risk_score}`}
                    style={{
                      height: `${Math.max(w.risk_score, 4)}%`,
                      background: LEVEL_COLORS[w.level],
                      opacity: w.hour_offset === hour ? 1 : 0.55,
                    }}
                  />
                ))}
              </div>
              <p className="muted">Risk by departure hour, next 48h (highlighted bar = slider).</p>
            </section>
          )}
        </div>

        <aside className="side-column">
          <div className="route-cards">
            {ranked.map((route, index) => (
              <RouteCard
                key={route.slug}
                route={route}
                color={ROUTE_COLORS[routes.findIndex((r) => r.slug === route.slug) % ROUTE_COLORS.length]}
                rank={index + 1}
                selected={route.slug === selectedSlug}
                recommended={index === 0}
                withinTolerance={route.summary.risk_score <= tolerance}
                onSelect={() => {
                  setSelectedSlug(route.slug);
                  setSelectedCheckpoint(null);
                }}
              />
            ))}
          </div>
          {selectedRoute && (
            <CheckpointPanel
              route={selectedRoute}
              selectedCheckpoint={selectedCheckpoint}
              onSelectCheckpoint={setSelectedCheckpoint}
            />
          )}
        </aside>
      </main>

      <footer className="footer">
        Risk = weighted wind, gusts, precipitation, visibility and temperature, plus an ice
        interaction term. Route score blends mean and worst checkpoint so one dangerous pass
        can't hide. Distances/durations are planning approximations.
      </footer>
    </div>
  );
}
