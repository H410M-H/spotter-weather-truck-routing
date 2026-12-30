import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

import { LEVEL_COLORS, ROUTE_COLORS } from "../lib/risk";
import type { Checkpoint, HeatPoint, Route } from "../lib/types";

interface Props {
  routes: Route[]; // routes with checkpoints loaded
  heatPoints: HeatPoint[];
  selectedSlug: string;
  showHeatmap: boolean;
  onSelectCheckpoint: (routeSlug: string, checkpoint: Checkpoint) => void;
}

/**
 * Leaflet map with route polylines, checkpoint markers and a canvas heat
 * layer. The heat layer is hand-rolled (radial gradients on a canvas synced
 * to map movement) instead of pulling leaflet.heat, whose types and React
 * integration are stale — fewer dependencies, same visual result.
 */
export default function MapView({
  routes,
  heatPoints,
  selectedSlug,
  showHeatmap,
  onSelectCheckpoint,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const heatCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ heatPoints, showHeatmap });
  stateRef.current = { heatPoints, showHeatmap };

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(
      [37.5, -102],
      5,
    );
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
      maxZoom: 12,
    }).addTo(map);

    const canvas = L.DomUtil.create("canvas", "heat-canvas") as HTMLCanvasElement;
    canvas.style.position = "absolute";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "450"; // above tiles (200), below markers (600)
    map.getPanes().overlayPane.appendChild(canvas);
    heatCanvasRef.current = canvas;

    const redraw = () => drawHeat(map, canvas, stateRef.current);
    map.on("move zoom resize", redraw);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    redraw();

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Redraw heat when data/toggle changes.
  useEffect(() => {
    if (mapRef.current && heatCanvasRef.current) {
      drawHeat(mapRef.current, heatCanvasRef.current, { heatPoints, showHeatmap });
    }
  }, [heatPoints, showHeatmap]);

  // Redraw routes + markers when data or selection changes.
  useEffect(() => {
    const map = mapRef.current;
    const layers = layerRef.current;
    if (!map || !layers) return;
    layers.clearLayers();

    routes.forEach((route, index) => {
      const checkpoints = route.checkpoints ?? [];
      if (!checkpoints.length) return;
      const selected = route.slug === selectedSlug;
      const latLngs = checkpoints.map(
        (cp) => [cp.latitude, cp.longitude] as [number, number],
      );
      L.polyline(latLngs, {
        color: ROUTE_COLORS[index % ROUTE_COLORS.length],
        weight: selected ? 5 : 3,
        opacity: selected ? 0.95 : 0.45,
      }).addTo(layers);

      checkpoints.forEach((cp) => {
        const marker = L.circleMarker([cp.latitude, cp.longitude], {
          radius: selected ? 8 : 6,
          color: "#0b1220",
          weight: 2,
          fillColor: LEVEL_COLORS[cp.risk.level],
          fillOpacity: 0.95,
        }).addTo(layers);
        marker.bindTooltip(
          `<strong>${cp.name}, ${cp.state}</strong><br/>${cp.weather.condition} · risk ${cp.risk.score} (${cp.risk.level})`,
          { direction: "top", offset: [0, -6] },
        );
        marker.on("click", () => onSelectCheckpoint(route.slug, cp));
      });
    });
  }, [routes, selectedSlug, onSelectCheckpoint]);

  return <div ref={containerRef} className="map" role="application" aria-label="Route weather risk map" />;
}

function drawHeat(
  map: L.Map,
  canvas: HTMLCanvasElement,
  { heatPoints, showHeatmap }: { heatPoints: HeatPoint[]; showHeatmap: boolean },
) {
  const size = map.getSize();
  const topLeft = map.containerPointToLayerPoint([0, 0]);
  L.DomUtil.setPosition(canvas, topLeft);
  canvas.width = size.x;
  canvas.height = size.y;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size.x, size.y);
  if (!showHeatmap) return;

  // Additive radial gradients: overlapping hot checkpoints build up to red,
  // exactly like a classic heatmap, coloured by absolute risk.
  ctx.globalCompositeOperation = "lighter";
  for (const point of heatPoints) {
    if (point.intensity < 0.08) continue;
    const p = map.latLngToContainerPoint([point.latitude, point.longitude]);
    const radius = 46 + point.intensity * 70;
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    const [r, g, b] = heatColor(point.intensity);
    gradient.addColorStop(0, `rgba(${r},${g},${b},${0.5 * point.intensity + 0.12})`);
    gradient.addColorStop(0.55, `rgba(${r},${g},${b},${0.22 * point.intensity})`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

/** Green -> amber -> orange -> red ramp matching the risk levels. */
export function heatColor(intensity: number): [number, number, number] {
  const stops: Array<[number, [number, number, number]]> = [
    [0, [34, 197, 94]],
    [0.35, [245, 158, 11]],
    [0.6, [249, 115, 22]],
    [0.85, [239, 68, 68]],
    [1, [185, 28, 28]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [x1, c1] = stops[i];
    const [x0, c0] = stops[i - 1];
    if (intensity <= x1) {
      const t = (intensity - x0) / (x1 - x0 || 1);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * t),
        Math.round(c0[1] + (c1[1] - c0[1]) * t),
        Math.round(c0[2] + (c1[2] - c0[2]) * t),
      ];
    }
  }
  return stops[stops.length - 1][1];
}
