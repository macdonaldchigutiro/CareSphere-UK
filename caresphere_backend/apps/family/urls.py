from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CareCircleViewSet,
    CareCircleMemberViewSet,
    CommunicationThreadViewSet,
    FamilyDecisionViewSet,
    FamilyNoteViewSet,
    SavedProviderViewSet,
)

from .shortlist import FamilyShortlistViewSet

router = DefaultRouter()
router.register("shortlist", FamilyShortlistViewSet, basename="family-shortlist")


router.register(
    "circles",
    CareCircleViewSet,
    basename="care-circle",
)

router.register(
    "members",
    CareCircleMemberViewSet,
    basename="care-circle-member",
)

router.register(
    "decisions",
    FamilyDecisionViewSet,
    basename="family-decision",
)

router.register(
    "notes",
    FamilyNoteViewSet,
    basename="family-note",
)

router.register(
    "saved-providers",
    SavedProviderViewSet,
    basename="saved-provider",
)

router.register(
    "discussions",
    CommunicationThreadViewSet,
    basename="family-discussion",
)

urlpatterns = [
    path(
        "",
        include(router.urls),
    ),
]
