import { LEVEL_COLORS } from "../lib/risk";
import type { Checkpoint, Route } from "../lib/types";

interface Props {
  route: Route;
  selectedCheckpoint: Checkpoint | null;
  onSelectCheckpoint: (checkpoint: Checkpoint) => void;
}

/** Checkpoint list for the selected lane + explainable risk breakdown. */
export default function CheckpointPanel({ route, selectedCheckpoint, onSelectCheckpoint }: Props) {
  const checkpoints = route.checkpoints ?? [];
  const active =
    checkpoints.find((cp) => cp.id === selectedCheckpoint?.id) ??
    checkpoints.reduce<Checkpoint | null>(
      (worst, cp) => (!worst || cp.risk.score > worst.risk.score ? cp : worst),
      null,
    );

  return (
    <section className="panel" aria-label={`Checkpoints for ${route.name}`}>
      <h2>
        {route.name} <span className="panel-subtitle">{route.cargo_note}</span>
      </h2>
      <div className="checkpoint-strip" role="listbox" aria-label="Weather checkpoints">
        {checkpoints.map((cp) => (
          <button
            key={cp.id}
            type="button"
            role="option"
            aria-selected={active?.id === cp.id}
            className={`checkpoint-chip${active?.id === cp.id ? " active" : ""}`}
            onClick={() => onSelectCheckpoint(cp)}
          >
            <span
              className="dot"
              style={{ background: LEVEL_COLORS[cp.risk.level] }}
              aria-hidden="true"
            />
            {cp.name}
            <strong>{cp.risk.score}</strong>
          </button>
        ))}
      </div>

      {active && (
        <div className="checkpoint-detail">
          <h3>
            {active.name}, {active.state}
            <span className="panel-subtitle">
              {" "}
              mile {active.mile_marker} · {active.elevation_ft.toLocaleString()} ft
            </span>
          </h3>
          <div className="weather-grid">
            <span>🌦 {active.weather.condition}</span>
            <span>🌡 {active.weather.temperature_f}°F</span>
            <span>
              💨 {active.weather.wind_mph} mph, gusts {active.weather.gust_mph}
            </span>
            <span>🌧 {active.weather.precipitation_mm_h} mm/h</span>
            <span>👁 {active.weather.visibility_miles} mi visibility</span>
            <span style={{ color: LEVEL_COLORS[active.risk.level] }}>
              Risk {active.risk.score} · {active.risk.level}
            </span>
          </div>
          {active.risk.factors.length > 0 ? (
            <>
              <h4>Why this score?</h4>
              <ul className="factor-list">
                {active.risk.factors.map((factor) => (
                  <li key={factor.key}>
                    <span>{factor.label}</span>
                    <span className="factor-bar" aria-hidden="true">
                      <span style={{ width: `${Math.min(factor.points * 3, 100)}%` }} />
                    </span>
                    <strong>+{factor.points}</strong>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">No significant hazards at this checkpoint.</p>
          )}
        </div>
      )}
    </section>
  );
}
