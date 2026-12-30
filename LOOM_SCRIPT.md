# Loom walkthrough script (~3 minutes)

**Setup before recording:** backend on :8000, frontend on :5173, browser at
http://127.0.0.1:5173, slider at +12h. Record screen + face cam if comfortable.
Speak naturally — this is a guide, not a teleprompter. Replace bracketed bits.

---

**[0:00–0:20] Hook + what it is**

> "Hi, I'm Hassaan. This is my Spotter assessment: a weather-aware truck
> routing dashboard. React and TypeScript on the front, Django REST on the
> back. A dispatcher compares three freight lanes — Chicago to Dallas, Denver
> to Phoenix, LA to Salt Lake City — and each lane is scored at eight weather
> checkpoints along the way."

**[0:20–0:55] The map, heatmap and slider**

> "The map shows all three lanes with a risk heatmap. Green is safe, red is
> severe. This slider is forecast time, zero to forty-eight hours —"
> *[drag slider slowly 0 → 24]* "— and you can see the storm cell travel
> along each lane, and the route cards on the right re-rank as conditions
> change. There's also a play button" *[click play, let it run ~5s, pause]*
> "so dispatch can watch the next two days evolve."

**[0:55–1:35] Route cards + explainable risk**

> "Each card shows the route risk score, estimated drive time including
> weather delay, and the worst checkpoint — because a route is only as safe
> as its worst stretch. My aggregation is sixty percent mean, forty percent
> peak, so seven calm checkpoints can't hide one dangerous pass."
> *[click the worst checkpoint chip, e.g. Pueblo]*
> "And every score is explainable. Here's exactly why this checkpoint scores
> high: low visibility contributes this much, gusts this much. The model
> weights visibility and wind highest, and there's an ice interaction term —
> precipitation at or below freezing adds up to eighteen extra points,
> because that's what actually ices bridges."

**[1:35–2:05] Tolerance + best departure window**

> "Dispatchers think in tolerances, so this slider flags any lane over your
> risk appetite." *[drag tolerance down until a card flags]*
> "And instead of only reporting risk now, the backend scans the next
> forty-eight hours and recommends the best departure window" *[point at the
> bar strip]* "— leave then, and this lane drops from moderate to low."

**[2:05–2:40] Architecture**

> "Under the hood: Django models for routes and checkpoints, a pure-Python
> risk engine that's unit-tested in isolation, and a weather provider
> interface. Default is a deterministic simulated provider — so this demo
> runs identically for every reviewer, offline, no API key. Flip one env var
> and it uses live Open-Meteo forecasts, with fallback if the network fails.
> The heatmap is a hand-rolled canvas layer rather than the stale
> leaflet.heat plugin. Twenty-eight backend tests, seven frontend tests,
> and CI runs both."

**[2:40–3:00] Close**

> "Next steps I'd take: real road geometry, NWS severe-weather alerts, and
> hours-of-service rules in the departure optimiser. Thanks for watching —
> the README has setup, API docs and the full risk model. Happy to walk
> through any of it live."

---

## Recording checklist

- [ ] Both servers running, page loaded, no console errors visible
- [ ] Slider starts at +12h (storm visible on all three lanes)
- [ ] Notifications/do-not-disturb on
- [ ] One take is fine; small stumbles are human, don't over-polish
- [ ] After recording: paste Loom link into the submission + README top
