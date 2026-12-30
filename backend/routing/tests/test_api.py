from django.core.management import call_command
from rest_framework.test import APITestCase


class ApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_routes", verbosity=0)

    def test_health(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["routes"], 3)
        self.assertEqual(response.data["provider"], "simulated")

    def test_route_list_returns_three_lanes_with_summaries(self):
        response = self.client.get("/api/routes/?hour=12")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["hour_offset"], 12)
        routes = response.data["routes"]
        self.assertEqual(len(routes), 3)
        for route in routes:
            self.assertIn("risk_score", route["summary"])
            self.assertIn("recommendation", route["summary"])
            self.assertIn("worst_checkpoint", route)
            self.assertEqual(route["checkpoint_count"], 8)

    def test_route_detail_scores_every_checkpoint(self):
        response = self.client.get("/api/routes/denver-phoenix/?hour=18")
        self.assertEqual(response.status_code, 200)
        checkpoints = response.data["route"]["checkpoints"]
        self.assertEqual(len(checkpoints), 8)
        for cp in checkpoints:
            self.assertIn("condition", cp["weather"])
            self.assertTrue(0 <= cp["risk"]["score"] <= 100)
            self.assertIn(cp["risk"]["level"], {"low", "moderate", "high", "severe"})

    def test_unknown_route_is_404(self):
        self.assertEqual(self.client.get("/api/routes/nope/").status_code, 404)

    def test_hour_validation(self):
        for bad in ("-1", "49", "soon"):
            response = self.client.get(f"/api/routes/?hour={bad}")
            self.assertEqual(response.status_code, 400, bad)

    def test_heatmap_covers_all_checkpoints_with_unit_intensity(self):
        response = self.client.get("/api/heatmap/?hour=12")
        self.assertEqual(response.status_code, 200)
        points = response.data["points"]
        self.assertEqual(len(points), 24)
        for point in points:
            self.assertTrue(0 <= point["intensity"] <= 1)
            self.assertAlmostEqual(point["intensity"], point["score"] / 100, places=2)

    def test_compare_ranks_safest_first_and_flags_tolerance(self):
        response = self.client.post(
            "/api/compare/", {"hour": 12, "risk_tolerance": 40}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        scores = [r["summary"]["risk_score"] for r in response.data["routes"]]
        self.assertEqual(scores, sorted(scores))
        self.assertEqual(response.data["recommended_slug"], response.data["routes"][0]["slug"])
        for route in response.data["routes"]:
            self.assertEqual(
                route["within_tolerance"], route["summary"]["risk_score"] <= 40
            )

    def test_compare_rejects_bad_tolerance(self):
        response = self.client.post(
            "/api/compare/", {"hour": 0, "risk_tolerance": 9000}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_best_window_is_the_minimum_of_scanned_windows(self):
        response = self.client.get("/api/routes/chicago-dallas/best-window/")
        self.assertEqual(response.status_code, 200)
        windows = response.data["windows"]
        self.assertEqual(len(windows), 25)  # 0..48 step 2
        self.assertEqual(
            response.data["best"]["risk_score"],
            min(w["risk_score"] for w in windows),
        )

    def test_slider_actually_changes_risk(self):
        early = self.client.get("/api/routes/?hour=0").data["routes"]
        later = self.client.get("/api/routes/?hour=18").data["routes"]
        self.assertNotEqual(
            [r["summary"]["risk_score"] for r in early],
            [r["summary"]["risk_score"] for r in later],
        )
