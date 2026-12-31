# -*- coding: utf-8 -*-
# core/timeutil.py - Time ke chhote helper: candle close time, IST format/date.
from datetime import datetime, timedelta, timezone

from core.config import IST, TF_MIN


def close_time(bar, tf):
    dt = bar["dt"]
    if tf == "1w":      # Somvaar 00:00 UTC + 7 din
        return dt + timedelta(days=7)
    if tf == "1M":      # agle month ki 1 tareekh 00:00 UTC
        y, m = (dt.year + 1, 1) if dt.month == 12 else (dt.year, dt.month + 1)
        return datetime(y, m, 1, tzinfo=timezone.utc)
    return dt + timedelta(minutes=TF_MIN[tf])

def ist_str(dt):
    return dt.astimezone(IST).strftime("%H:%M IST")

def ist_date(dt):
    return dt.astimezone(IST).date()
