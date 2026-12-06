"""Hourly care affordability; unknown rates are never treated as zero."""
from decimal import Decimal, InvalidOperation


def positive_decimal(value):
    try:
        number = Decimal(str(value))
        return number if number.is_finite() and number > 0 else None
    except (InvalidOperation, ValueError, TypeError):
        return None


def assess_hourly_budget(weekly_budget, hours, minimum_rate=None, maximum_rate=None):
    budget = positive_decimal(weekly_budget)
    hours = positive_decimal(hours)
    if budget is None or hours is None or hours > 168:
        raise ValueError("Enter a positive weekly budget and care hours between 0 and 168.")
    low = positive_decimal(minimum_rate)
    high = positive_decimal(maximum_rate)
    if low is not None and high is not None and low > high:
        low = high = None
    lower_cost = low * hours if low is not None else None
    upper_cost = high * hours if high is not None else None
    if upper_cost is not None and upper_cost <= budget:
        status = "within_budget"
    elif lower_cost is not None and lower_cost > budget:
        status = "above_budget"
    elif lower_cost is not None and upper_cost is not None:
        status = "quote_required"
    else:
        status = "pricing_unknown"
    return {
        "status": status,
        "weekly_cost_min": lower_cost,
        "weekly_cost_max": upper_cost,
        "affordable_hourly_rate": budget / hours,
    }
