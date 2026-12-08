"""Shared provider shortlist API, scoped to active care circle membership."""
from django.db import IntegrityError, transaction
from rest_framework import serializers, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError
from apps.care_providers.models import CareProvider, ExternalProviderLocation
from .models import CareCircle, CareCircleMember, FamilyShortlist


def allowed_circles(user, write=False):
    memberships = CareCircleMember.objects.filter(user=user, is_active=True, care_circle__is_active=True)
    if write:
        memberships = memberships.filter(role__in=["primary", "admin", "decision_maker", "contributor"])
    return CareCircle.objects.filter(id__in=memberships.values("care_circle_id"))


class FamilyShortlistSerializer(serializers.ModelSerializer):
    care_circle = serializers.PrimaryKeyRelatedField(queryset=CareCircle.objects.none())
    provider = serializers.PrimaryKeyRelatedField(queryset=CareProvider.objects.all(), required=False, allow_null=True)
    external_provider = serializers.PrimaryKeyRelatedField(queryset=ExternalProviderLocation.objects.filter(is_active=True), required=False, allow_null=True)
    provider_details = serializers.SerializerMethodField()

    class Meta:
        model = FamilyShortlist
        fields = ("id", "care_circle", "provider", "external_provider", "provider_details", "added_by", "notes", "created_at")
        read_only_fields = ("id", "added_by", "created_at")
        validators = []

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            self.fields["care_circle"].queryset = allowed_circles(request.user, write=True)

    def validate(self, attrs):
        if self.instance:
            if set(self.initial_data) - {"notes"}:
                raise serializers.ValidationError("Only notes may be updated.")
            return attrs
        if bool(attrs.get("provider")) == bool(attrs.get("external_provider")):
            raise serializers.ValidationError("Select exactly one provider.")
        return attrs

    def get_provider_details(self, obj):
        p = obj.provider or obj.external_provider
        external = obj.external_provider_id is not None
        return {
            "id": str(p.pk),
            "source": "external" if external else "internal",
            "name": p.name if external else p.company_name,
            "postcode": p.postcode,
            "cqc_rating": p.cqc_rating,
            "care_types": p.care_types,
            "phone": p.phone,
            "website": p.website,
            "cqc_url": p.location_url if external else None,
            "hourly_rate_min": None if external else p.hourly_rate_min,
            "hourly_rate_max": None if external else p.hourly_rate_max,
        }


class FamilyShortlistViewSet(viewsets.ModelViewSet):
    serializer_class = FamilyShortlistSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    @action(detail=False, methods=["get"], url_path="circles")
    def circles(self, request):
        writable = set(allowed_circles(request.user, write=True).values_list("pk", flat=True))
        circles = allowed_circles(request.user).select_related("service_user")
        return Response([{"id": str(c.pk), "name": c.name, "service_user": str(c.service_user_id),
                          "service_user_name": c.service_user.full_name, "can_write": c.pk in writable}
                         for c in circles])

    def get_queryset(self):
        qs = FamilyShortlist.objects.filter(care_circle__in=allowed_circles(self.request.user)).select_related("provider", "external_provider")
        circle = self.request.query_params.get("care_circle")
        if circle:
            from uuid import UUID
            try:
                circle = UUID(circle)
            except ValueError:
                raise ValidationError({"care_circle": "Invalid circle ID."})
            qs = qs.filter(care_circle_id=circle)
        return qs

    def require_write(self, circle_id):
        if not allowed_circles(self.request.user, write=True).filter(pk=circle_id).exists():
            raise PermissionDenied("Your family role does not permit shortlist changes.")

    def perform_create(self, serializer):
        self.require_write(serializer.validated_data["care_circle"].pk)
        try:
            with transaction.atomic():
                serializer.save(added_by=self.request.user)
        except IntegrityError:
            raise ValidationError("This provider could not be added; it may already be shortlisted.")

    def perform_update(self, serializer):
        self.require_write(serializer.instance.care_circle_id)
        serializer.save()

    def perform_destroy(self, instance):
        self.require_write(instance.care_circle_id)
        instance.delete()
