from django.test import SimpleTestCase, Client
from .risk import assess, recommend
class RiskTests(SimpleTestCase):
    def test_thresholds(self):
        self.assertEqual(assess(10,0,0,20000)[0],0)
        self.assertEqual(assess(30,0,0,20000)[0],1)
        self.assertEqual(assess(40,0,0,20000)[0],2)
        self.assertEqual(assess(50,0,0,20000)[0],3)
        self.assertEqual(assess(60,0,0,20000)[0],4)
        self.assertEqual(assess(0,0.6,0,20000)[0],3)
        self.assertEqual(assess(0,0,2.5,20000)[0],3)
    def test_load_rules(self):
        self.assertEqual(assess(46,0,0,31000)[0],4)
        self.assertEqual(assess(46,0,0,30000)[0],3)
        self.assertEqual(assess(36,0,0,41000)[0],3)
        self.assertEqual(assess(55,0,0,1000)[0],4)
    def test_recommend_prefers_safety_over_speed(self):
        fast={"summary":{"severe_miles":10,"no_travel_miles":0,"high_miles":0,"avg_risk":1,"duration_hours":5}}
        safe={"summary":{"severe_miles":0,"no_travel_miles":0,"high_miles":20,"avg_risk":2,"duration_hours":9}}
        self.assertEqual(recommend([fast,safe]),1)

class SlashlessApiTests(SimpleTestCase):
    # Syncbay edge 308-strips trailing slashes; slashless must reach Django JSON, not SPA HTML.
    def test_health_slashless_and_slash(self):
        c=Client()
        for url in ("/backend/health","/backend/health/"):
            r=c.get(url); self.assertEqual(r.status_code,200); self.assertTrue(r.json()["ok"])
    def test_routes_slashless_reaches_django(self):
        r=Client().get("/backend/routes")
        self.assertEqual(r.status_code,405); self.assertEqual(r.json()["error"],"POST only")
