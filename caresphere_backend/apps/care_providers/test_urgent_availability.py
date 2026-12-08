from datetime import datetime, timedelta, time, timezone
from types import SimpleNamespace
from django.test import SimpleTestCase
from .services.urgent_availability import assess_urgent_availability, urgent_deadline


class UrgentAvailabilityTests(SimpleTestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 8, 10, tzinfo=timezone.utc)
        self.end = urgent_deadline("24h", self.now)
        self.provider = SimpleNamespace(is_accepting_clients=True, current_clients=0,
            max_capacity=2, is_verified=True, emergency_care_available=True)
        self.slot = SimpleNamespace(is_recurring=False, is_booked=False,
            is_available=True, slot_type="hourly", start_date=self.now.date(),
            start_time=time(12), end_time=time(13))

    def assess(self):
        return assess_urgent_availability(self.provider, [self.slot], self.now, self.end, "domiciliary")["status"]

    def test_available(self):
        self.assertEqual(self.assess(), "slots_listed")

    def test_booked(self):
        self.slot.is_booked = True
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_expired(self):
        self.slot.start_time = time(8)
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_outside_window(self):
        self.slot.start_date += timedelta(days=2)
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_recurring(self):
        self.slot.is_recurring = True
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_incompatible(self):
        self.slot.slot_type = "respite"
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_full(self):
        self.provider.current_clients = 2
        self.assertEqual(self.assess(), "unavailable")

    def test_unverified(self):
        self.provider.is_verified = False
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_external(self):
        self.provider = None
        self.assertEqual(self.assess(), "contact_to_confirm")

    def test_today(self):
        self.assertEqual(urgent_deadline("today", self.now).hour, 0)

    def test_invalid(self):
        with self.assertRaises(ValueError):
            urgent_deadline("invalid", self.now)
