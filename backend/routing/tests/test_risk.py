from django.test import SimpleTestCase

from routing.services.risk import Weather, level_for, score_weather, summarise_route

CALM = Weather("Clear", 70, 5, 10, 0, 10)
STORM = Weather("Thunderstorms", 62, 38, 58, 12, 0.8)
ICE = Weather("Snow", 28, 18, 30, 3, 2.0)
SAME_BUT_WARM = Weather("Rain", 45, 18, 30, 3, 2.0)


class ScoreWeatherTests(SimpleTestCase):
    def test_calm_weather_is_low_risk(self):
        result = score_weather(CALM)
        self.assertLess(result["score"], 10)
        self.assertEqual(result["level"], "low")

    def test_storm_is_high_or_severe(self):
        result = score_weather(STORM)
        self.assertGreaterEqual(result["score"], 60)
        self.assertIn(result["level"], {"high", "severe"})

    def test_score_is_capped_at_100(self):
        extreme = Weather("Thunderstorms", 20, 80, 120, 40, 0.1)
        self.assertLessEqual(score_weather(extreme)["score"], 100)

    def test_ice_interaction_adds_risk_vs_same_weather_warm(self):
        icy = score_weather(ICE)
        warm = score_weather(SAME_BUT_WARM)
        self.assertGreater(icy["score"], warm["score"])
        self.assertIn("ice", {f["key"] for f in icy["factors"]})
        self.assertNotIn("ice", {f["key"] for f in warm["factors"]})

    def test_factors_are_explained_and_sorted(self):
        factors = score_weather(STORM)["factors"]
        self.assertTrue(factors)
        points = [f["points"] for f in factors]
        self.assertEqual(points, sorted(points, reverse=True))
        self.assertTrue(all(f["label"] for f in factors))

    def test_visibility_alone_can_raise_risk(self):
        fog = Weather("Fog", 55, 3, 6, 0, 0.3)
        self.assertGreater(score_weather(fog)["score"], score_weather(CALM)["score"] + 15)

    def test_levels_at_boundaries(self):
        self.assertEqual(level_for(34.9), "low")
        self.assertEqual(level_for(35), "moderate")
        self.assertEqual(level_for(60), "high")
        self.assertEqual(level_for(80), "severe")


class SummariseRouteTests(SimpleTestCase):
    def test_peak_is_not_hidden_by_calm_checkpoints(self):
        summary = summarise_route([5, 5, 5, 5, 5, 5, 5, 95], 10)
        self.assertGreater(summary["risk_score"], summary["mean_score"])
        self.assertEqual(summary["peak_score"], 95)

    def test_no_delay_in_low_band(self):
        summary = summarise_route([10, 20, 30], 12)
        self.assertEqual(summary["estimated_delay_hours"], 0)
        self.assertEqual(summary["estimated_duration_hours"], 12)

    def test_delay_grows_with_risk_and_is_capped(self):
        moderate = summarise_route([60, 60], 10)
        extreme = summarise_route([100, 100], 10)
        self.assertGreater(moderate["estimated_delay_hours"], 0)
        self.assertGreater(extreme["estimated_delay_hours"], moderate["estimated_delay_hours"])
        self.assertLessEqual(extreme["estimated_delay_hours"], 6)  # 60% cap of 10h

    def test_recommendation_escalates(self):
        self.assertIn("Depart as planned", summarise_route([10], 10)["recommendation"])
        self.assertIn("Hold departure", summarise_route([95], 10)["recommendation"])

    def test_empty_scores_rejected(self):
        with self.assertRaises(ValueError):
            summarise_route([], 10)
