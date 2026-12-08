from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.service_users.models import ServiceUserProfile
from .models import CareCircle, CareCircleMember, FamilyDecision


class FamilyDecisionConsensusTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.users = [
            User.objects.create_user(username=f"family-test-{i}", email=f"family-test-{i}@example.com")
            for i in range(5)
        ]
        recipient = ServiceUserProfile.objects.create(
            managed_by=self.users[0], first_name="Test", last_name="Recipient"
        )
        self.circle = CareCircle.objects.create(service_user=recipient, consensus_threshold=75)
        for i, user in enumerate(self.users):
            CareCircleMember.objects.create(
                care_circle=self.circle, user=user,
                role="primary" if i == 0 else ("viewer" if i == 4 else "decision_maker"),
                relationship="child", can_make_decisions=i < 4,
            )
        self.decision = FamilyDecision.objects.create(
            care_circle=self.circle, created_by=self.users[0],
            title="Test provider selection", description="Synthetic test only",
            decision_type="provider_selection", options=["Provider A", "Provider B"],
            status="voting", minimum_votes=4, allow_abstain=True,
        )
        self.client = APIClient()
        self.base = f"/api/family/decisions/{self.decision.pk}/"

    def vote(self, index, option="Provider A", abstain=False):
        self.client.force_authenticate(user=self.users[index])
        return self.client.post(self.base + "vote/", {
            "chosen_option": option, "is_abstained": abstain,
        }, format="json")

    def calculate(self):
        self.client.force_authenticate(user=self.users[0])
        return self.client.post(self.base + "calculate-result/", {}, format="json")

    def assert_result(self, options, expected_status, rate, winner):
        for i, option in enumerate(options):
            response = self.vote(i, option or "", abstain=option is None)
            self.assertEqual(response.status_code, 201, response.data)
        response = self.calculate()
        self.assertEqual(response.status_code, 200, response.data)
        self.decision.refresh_from_db()
        self.assertEqual(self.decision.status, expected_status)
        self.assertAlmostEqual(float(self.decision.approval_rate), rate)
        self.assertEqual(self.decision.chosen_option, winner)
        self.assertEqual(self.decision.total_votes, len(options))

    def test_unanimous(self):
        self.assert_result(["Provider A"] * 4, "approved", 100, "Provider A")

    def test_exact_consensus(self):
        self.assert_result(["Provider A"] * 3 + ["Provider B"], "approved", 75, "Provider A")

    def test_split_vote(self):
        self.assert_result(["Provider A"] * 2 + ["Provider B"] * 2, "rejected", 50, None)

    def test_insufficient_votes(self):
        self.assertEqual(self.vote(0).status_code, 201)
        self.assertEqual(self.calculate().status_code, 400)
        self.decision.refresh_from_db()
        self.assertEqual(self.decision.status, "voting")

    def test_duplicate_vote(self):
        self.assertEqual(self.vote(0).status_code, 201)
        self.assertEqual(self.vote(0, "Provider B").status_code, 400)
        self.assertEqual(self.decision.votes.count(), 1)

    def test_viewer_cannot_vote(self):
        self.assertEqual(self.vote(4).status_code, 403)
        self.assertEqual(self.decision.votes.count(), 0)

    def test_abstention_excluded_from_approval_denominator(self):
        self.assert_result(["Provider A"] * 3 + [None], "approved", 100, "Provider A")

    def test_all_abstain(self):
        self.assert_result([None] * 4, "rejected", 0, None)

    def test_outsider_cannot_vote(self):
        outsider = get_user_model().objects.create_user(
            username="outsider-test", email="outsider-test@example.com"
        )
        self.client.force_authenticate(user=outsider)
        response = self.client.post(self.base + "vote/", {"chosen_option": "Provider A"}, format="json")
        self.assertIn(response.status_code, (403, 404))
        self.assertEqual(self.decision.votes.count(), 0)
