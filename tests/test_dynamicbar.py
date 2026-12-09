from pathlib import Path
import importlib.util
import unittest

from jarvis.backend.api import DesktopAPI, _Flights
from jarvis.ui.dynamicbar.window import Bridge


ROOT = Path(__file__).resolve().parents[1]


class DynamicBarTests(unittest.TestCase):
    def test_removed_desktop_ui_has_no_active_package_or_entry_page(self):
        self.assertIsNone(importlib.util.find_spec("jarvis.ui.nexus"))
        self.assertFalse((ROOT / "web_ui" / "index.html").exists())
        for page in ("dashboard.html", "companion.html", "neo-bridge.js"):
            self.assertTrue((ROOT / "jarvis" / "ui" / "dynamicbar" / page).is_file())
        self.assertFalse((ROOT / "jarvis" / "ui" / "dynamicbar" / "bar.html").exists())

    def test_dynamicbar_has_the_feature_tabs(self):
        dashboard = (ROOT / "jarvis" / "ui" / "dynamicbar" / "dashboard.html").read_text(
            encoding="utf-8")
        companion = (ROOT / "jarvis" / "ui" / "dynamicbar" / "companion.html").read_text(
            encoding="utf-8")
        bridge = (ROOT / "jarvis" / "ui" / "dynamicbar" / "neo-bridge.js").read_text(
            encoding="utf-8")
        self.assertIn('id="app"', dashboard)
        self.assertIn('id="neo"', companion)
        self.assertIn("request('chat.send'", bridge)
        self.assertIn('id="dashboard"', companion)
        self.assertIn("request('ui.dashboard',{})", bridge)
        backend = (ROOT / "jarvis" / "backend" / "api.py").read_text(encoding="utf-8")
        self.assertIn('"ui.dashboard.open"', backend)
        self.assertIn('Opening the NEO dashboard.', backend)
        self.assertIn('"ui.dashboard.open"', backend)
        self.assertIn("request('telemetry'", bridge)
        self.assertIn("request('flights.status'", bridge)
        self.assertTrue((ROOT / "jarvis" / "ui" / "dynamicbar" / "flight-map.js").is_file())
        self.assertIn("['flight','Flights']", dashboard)
        self.assertNotIn("preview reply", dashboard.lower())
        self.assertNotIn("preview reply", companion.lower())

    def test_flight_feed_updates_and_errors_reach_the_ui(self):
        events = []
        flights = _Flights(lambda kind, data: events.append((kind, data)))
        flights._on_record({"aircraft": [{"lat": 25.2, "lon": 55.3}],
                            "count": 1, "updated_at": 123.0})
        self.assertEqual(events[-1][0], "flights")
        self.assertEqual(events[-1][1]["count"], 1)
        flights._on_record({"aircraft": [], "count": 0,
                            "error": "OpenSky rate limited"})
        self.assertEqual(events[-1][1]["error"], "OpenSky rate limited")
        self.assertEqual(flights.last_error, "OpenSky rate limited")

    def test_dynamicbar_uses_a_readable_default_floating_size(self):
        source = (ROOT / "jarvis" / "ui" / "dynamicbar" / "window.py").read_text(
            encoding="utf-8")
        self.assertIn('DynamicBarWindow("companion.html", True', source)
        self.assertIn('DynamicBarWindow("dashboard.html", False', source)
        self.assertIn("BAR_WIDTH = 540", source)
        self.assertIn("BAR_HEIGHT = 96", source)
        self.assertIn("EXPANDED_HEIGHT = 720", source)

    def test_settings_and_plugin_pages_use_live_backend_data(self):
        dashboard = (ROOT / "jarvis" / "ui" / "dynamicbar" / "dashboard.html").read_text(
            encoding="utf-8")
        bridge = (ROOT / "jarvis" / "ui" / "dynamicbar" / "neo-bridge.js").read_text(
            encoding="utf-8")
        self.assertIn("settings.overview", bridge)
        self.assertIn("settings.setSecret", bridge)
        self.assertIn("settings.test'+testMap", bridge)
        self.assertIn("settings.listPlugins", bridge)
        self.assertIn("settings.setPlugin", bridge)
        self.assertIn("plugins-panel", dashboard)
        self.assertNotIn("Browsing and installing new skills isn’t available yet", dashboard)

    def test_gesture_start_error_is_returned_to_the_page(self):
        class Window:
            def set_gestures(self, enabled):
                return {"ok": False, "state": "error", "message": "Camera unavailable"}

        class Host:
            _win = Window()

        bridge = Bridge(None, Host())
        result = bridge._ui("ui.gesture", {"enabled": True})
        self.assertFalse(result["ok"])
        self.assertEqual(result["state"], "error")

    def test_system_controls_reject_out_of_range_values(self):
        api = DesktopAPI.__new__(DesktopAPI)
        self.assertFalse(api.route("system.audio.set", {"volume": 101})["ok"])
        self.assertFalse(api.route("system.brightness.set", {"brightness": -1})["ok"])


if __name__ == "__main__":
    unittest.main()
