from dataclasses import dataclass

from apps.care_providers.models import Settlement


class SettlementNotFound(ValueError):
    pass


class AmbiguousSettlement(ValueError):
    def __init__(self, choices):
        self.choices = choices
        super().__init__("Multiple settlements match. Specify the local authority or postcode district.")


@dataclass(frozen=True)
class SettlementCoordinates:
    postcode: str
    latitude: float
    longitude: float
    country: str = "England"


def resolve_search_settlement(value):
    """Resolve exact settlement names, optionally qualified by authority or district."""
    parts = value.split(",", 1)
    name = " ".join(parts[0].casefold().split())
    qualifier = parts[1].strip().casefold() if len(parts) > 1 else ""
    matches = list(Settlement.objects.filter(name_key=name).order_by("local_authority", "postcode_district", "os_id"))
    if qualifier:
        matches = [p for p in matches if qualifier in (p.local_authority.casefold(), p.postcode_district.casefold(), p.os_id.casefold())]
    if not matches:
        raise SettlementNotFound("No matching English settlement found. Check the name or enter a full postcode.")
    if len(matches) > 1:
        raise AmbiguousSettlement([
            {"name": p.name, "local_authority": p.local_authority,
             "postcode_district": p.postcode_district, "os_id": p.os_id}
            for p in matches[:50]
        ])
    place = matches[0]
    label = ", ".join(filter(None, [place.name, place.local_authority]))
    return SettlementCoordinates(label, place.latitude, place.longitude)
