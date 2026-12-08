from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.care_providers.models import ExternalProviderLocation
from apps.service_users.models import ServiceUserProfile
from .models import CareCircle, CareCircleMember, FamilyShortlist


class FamilyShortlistTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.primary = User.objects.create_user(username="test-primary")
        cls.decision = User.objects.create_user(username="test-decision")
        cls.viewer = User.objects.create_user(username="test-viewer")
        cls.outsider = User.objects.create_user(username="test-outsider")
        cls.inactive = User.objects.create_user(username="test-inactive")
        recipient = ServiceUserProfile.objects.create(managed_by=cls.primary, first_name="Test recipient")
        cls.circle = CareCircle.objects.create(service_user=recipient)
        for user, role, active in [
            (cls.primary, "primary", True),
            (cls.decision, "decision_maker", True),
            (cls.viewer, "viewer", True),
            (cls.inactive, "contributor", False),
        ]:
            CareCircleMember.objects.create(care_circle=cls.circle, user=user, role=role, relationship="child", is_active=active)
        cls.provider = ExternalProviderLocation.objects.create(
            cqc_location_id="TEST-LOCATION", name="Synthetic test care provider",
            postcode="HP1 1AA", location_url="https://example.com/test",
            last_seen_at=timezone.now(), content_hash="test",
        )

    def setUp(self):
        self.client = APIClient()
        self.url = reverse("family-shortlist-list")
        self.payload = {"care_circle": str(self.circle.pk), "external_provider": str(self.provider.pk), "notes": "Test notes"}

    def create_entry(self):
        self.client.force_authenticate(user=self.primary)
        response = self.client.post(self.url, self.payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        return reverse("family-shortlist-detail", args=[response.data["id"]])

    def test_anonymous_blocked(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_create_and_duplicate(self):
        self.create_entry()
        response = self.client.post(self.url, self.payload, format="json")
        self.assertEqual(response.status_code, 400, response.data)
        self.assertEqual(FamilyShortlist.objects.count(), 1)

    def test_shared_read_and_unknown_price(self):
        detail = self.create_entry()
        self.client.force_authenticate(user=self.decision)
        response = self.client.get(detail)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["provider_details"]["name"], self.provider.name)
        self.assertIsNone(response.data["provider_details"]["hourly_rate_min"])

    def test_viewer_read_only(self):
        detail = self.create_entry()
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(self.client.get(detail).status_code, 200)
        self.assertIn(self.client.post(self.url, self.payload, format="json").status_code, (400, 403))
        self.assertEqual(self.client.patch(detail, {"notes": "Denied"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(detail).status_code, 403)

    def test_outsider_and_inactive_blocked(self):
        detail = self.create_entry()
        for user in (self.outsider, self.inactive):
            self.client.force_authenticate(user=user)
            self.assertEqual(self.client.get(detail).status_code, 404)
            self.assertIn(self.client.post(self.url, self.payload, format="json").status_code, (400, 403))
            response = self.client.get(self.url)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(response.data.get("results", []) if isinstance(response.data, dict) else response.data), 0)

    def test_notes_and_delete(self):
        detail = self.create_entry()
        self.client.force_authenticate(user=self.decision)
        response = self.client.patch(detail, {"notes": "Updated"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["notes"], "Updated")
        self.assertEqual(self.client.delete(detail).status_code, 204)
        self.assertFalse(FamilyShortlist.objects.exists())

    def test_provider_reference_required(self):
        self.client.force_authenticate(user=self.primary)
        response = self.client.post(self.url, {"care_circle": str(self.circle.pk)}, format="json")
        self.assertEqual(response.status_code, 400, response.data)

    def test_provider_reference_immutable(self):
        detail = self.create_entry()
        response = self.client.patch(detail, {"external_provider": None}, format="json")
        self.assertEqual(response.status_code, 400, response.data)
