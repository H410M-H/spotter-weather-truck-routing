import { LEVEL_COLORS, formatDuration } from "../lib/risk";
import type { Route } from "../lib/types";

interface Props {
  route: Route;
  color: string;
  rank: number;
  selected: boolean;
  recommended: boolean;
  withinTolerance: boolean;
  onSelect: () => void;
}

export default function RouteCard({
  route,
  color,
  rank,
  selected,
  recommended,
  withinTolerance,
  onSelect,
}: Props) {
  const { summary } = route;
  return (
    <button
      type="button"
      className={`route-card${selected ? " selected" : ""}`}
      style={{ borderTopColor: color }}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <div className="route-card-head">
        <span className="route-name">{route.name}</span>
        {recommended && <span className="badge badge-recommended">Safest now</span>}
        {!withinTolerance && <span className="badge badge-over">Over tolerance</span>}
      </div>
      <div className="route-meta">
        {route.highway} · {route.distance_miles.toLocaleString()} mi · rank #{rank}
      </div>
      <div className="risk-row">
        <span
          className="risk-score"
          style={{ color: LEVEL_COLORS[summary.level] }}
          aria-label={`Risk score ${summary.risk_score}, ${summary.level}`}
        >
          {summary.risk_score}
        </span>
        <div className="risk-bar" aria-hidden="true">
          <div
            className="risk-bar-fill"
            style={{
              width: `${summary.risk_score}%`,
              background: LEVEL_COLORS[summary.level],
            }}
          />
        </div>
        <span className="risk-level">{summary.level}</span>
      </div>
      <dl className="route-stats">
        <div>
          <dt>Drive time</dt>
          <dd>
            {formatDuration(summary.estimated_duration_hours)}
            {summary.estimated_delay_hours > 0 && (
              <span className="delay"> (+{formatDuration(summary.estimated_delay_hours)})</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Worst checkpoint</dt>
          <dd>
            {route.worst_checkpoint.name}, {route.worst_checkpoint.state} ·{" "}
            {route.worst_checkpoint.score}
          </dd>
        </div>
      </dl>
      <p className="recommendation">{summary.recommendation}</p>
    </button>
  );
}
