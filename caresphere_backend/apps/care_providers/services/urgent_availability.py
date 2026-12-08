from datetime import datetime, timedelta, timezone as utc
from zoneinfo import ZoneInfo

from django.utils import timezone

UK = ZoneInfo("Europe/London")
TIMEFRAMES = {"today", "24h", "48h", "7d"}


def urgent_deadline(timeframe, now):
    if timeframe not in TIMEFRAMES:
        raise ValueError("Choose today, 24h, 48h or 7d.")
    if timeframe == "today":
        tomorrow = now.astimezone(UK).date() + timedelta(days=1)
        return datetime.combine(tomorrow, datetime.min.time(), tzinfo=UK)
    return now.astimezone(utc.utc) + timedelta(hours={"24h": 24, "48h": 48, "7d": 168}[timeframe])


def assess_urgent_availability(provider, slots, now, deadline, care_type):
    unknown = {"status": "contact_to_confirm", "earliest_start": None}
    if provider is None:
        return unknown
    if not provider.is_accepting_clients or provider.current_clients >= provider.max_capacity:
        return {"status": "unavailable", "earliest_start": None}
    if not provider.is_verified or not provider.emergency_care_available:
        return unknown
    compatible = {"domiciliary": {"hourly"}, "live_in": {"live_in"},
                  "respite": {"respite"}, "day_care": {"day_care"}}.get(care_type, set())
    starts = []
    for slot in slots:
        if slot.is_recurring or slot.is_booked or not slot.is_available:
            continue
        if slot.slot_type not in compatible or slot.end_time <= slot.start_time:
            continue
        start = datetime.combine(slot.start_date, slot.start_time, tzinfo=UK)
        if now <= start < deadline:
            starts.append(start)
    if not starts:
        return unknown
    return {"status": "slots_listed", "earliest_start": min(starts).isoformat()}
