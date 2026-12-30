"""The three demo freight lanes and their weather checkpoints.

Coordinates are city centroids rounded to 2dp; mile markers and durations are
approximate planning values, labelled as such in the UI. Keeping this as data
(not code paths) means a fourth lane is a data change, not a refactor.
"""

ROUTES = [
    {
        "slug": "chicago-dallas",
        "name": "Chicago → Dallas",
        "origin": "Chicago, IL",
        "destination": "Dallas, TX",
        "highway": "I-55 / I-44 / I-35",
        "distance_miles": 967,
        "base_duration_hours": 14.5,
        "cargo_note": "High-volume retail replenishment lane",
        "checkpoints": [
            # name, state, lat, lng, mile, elevation_ft
            ("Chicago", "IL", 41.88, -87.63, 0, 597),
            ("Springfield", "IL", 39.78, -89.65, 200, 597),
            ("St. Louis", "MO", 38.63, -90.20, 297, 466),
            ("Rolla", "MO", 37.95, -91.77, 396, 1184),
            ("Springfield", "MO", 37.21, -93.29, 512, 1324),
            ("Tulsa", "OK", 36.15, -95.99, 696, 722),
            ("Oklahoma City", "OK", 35.47, -97.52, 798, 1201),
            ("Dallas", "TX", 32.78, -96.80, 967, 430),
        ],
    },
    {
        "slug": "denver-phoenix",
        "name": "Denver → Phoenix",
        "origin": "Denver, CO",
        "destination": "Phoenix, AZ",
        "highway": "I-25 / I-40 / I-17",
        "distance_miles": 821,
        "base_duration_hours": 12.5,
        "cargo_note": "Mountain grades + high-desert crosswinds",
        "checkpoints": [
            ("Denver", "CO", 39.74, -104.99, 0, 5280),
            ("Colorado Springs", "CO", 38.83, -104.82, 70, 6035),
            ("Pueblo", "CO", 38.27, -104.61, 114, 4692),
            ("Santa Fe", "NM", 35.69, -105.94, 344, 7199),
            ("Albuquerque", "NM", 35.08, -106.65, 420, 5312),
            ("Flagstaff", "AZ", 35.20, -111.65, 706, 6909),
            ("Camp Verde", "AZ", 34.56, -111.85, 761, 3147),
            ("Phoenix", "AZ", 33.45, -112.07, 821, 1086),
        ],
    },
    {
        "slug": "los-angeles-salt-lake-city",
        "name": "Los Angeles → Salt Lake City",
        "origin": "Los Angeles, CA",
        "destination": "Salt Lake City, UT",
        "highway": "I-15",
        "distance_miles": 688,
        "base_duration_hours": 10.5,
        "cargo_note": "Port freight northbound; Cajon Pass + Utah grades",
        "checkpoints": [
            ("Los Angeles", "CA", 34.05, -118.24, 0, 285),
            ("Barstow", "CA", 34.90, -117.02, 115, 2175),
            ("Las Vegas", "NV", 36.17, -115.14, 270, 2001),
            ("St. George", "UT", 37.10, -113.58, 391, 2880),
            ("Cedar City", "UT", 37.68, -113.06, 443, 5846),
            ("Beaver", "UT", 38.28, -112.64, 495, 5890),
            ("Provo", "UT", 40.23, -111.66, 644, 4551),
            ("Salt Lake City", "UT", 40.76, -111.89, 688, 4226),
        ],
    },
]
