# -*- coding: utf-8 -*-
# news/calendar.py - ForexFactory red-folder calendar aur Market View ke liye news warning.
import json
from datetime import datetime, timedelta

from core.cache import cached_swr
from core.config import FF_CALENDAR_URL, IST
from core.data_feed import http_get

def build_calendar():
    """ForexFactory calendar: USD red-folder, aaj + agle 3 din (IST time)."""
    calendar = []
    try:
        ff = json.loads(http_get(FF_CALENDAR_URL,
                                 timeout=9).decode("utf-8", "replace"))
        now = datetime.now(IST)
        for ev in ff:
            if ev.get("country") != "USD" or ev.get("impact") != "High":
                continue
            try:
                dt = datetime.fromisoformat(ev["date"]).astimezone(IST)
            except Exception:
                continue
            if now - timedelta(hours=6) <= dt <= now + timedelta(days=4):
                calendar.append({"title": ev.get("title"), "time_ist": dt.strftime("%d %b %H:%M IST"),
                                 "forecast": ev.get("forecast") or "-",
                                 "previous": ev.get("previous") or "-"})
        calendar.sort(key=lambda x: x["time_ist"])
    except Exception:
        calendar = []
    return calendar


def get_news_warning():
    """Market View ke liye agli red-folder news ki chetaavni (30 min cache)."""
    def _news_warning():
        ff = json.loads(http_get(FF_CALENDAR_URL, timeout=9).decode("utf-8", "replace"))
        now = datetime.now(IST)
        upcoming = []
        for ev in ff:
            if ev.get("country") == "USD" and ev.get("impact") == "High":
                dt = datetime.fromisoformat(ev["date"]).astimezone(IST)
                if dt >= now:
                    upcoming.append((dt, ev.get("title")))
        if not upcoming:
            return "Agle kuch din mein koi USD red-folder news nahi hai."
        dt, title = min(upcoming)
        mins = int((dt - now).total_seconds() // 60)
        when = f"{mins} min mein" if mins < 120 else dt.strftime("%d %b %H:%M IST")
        return f"⚠️ {title} — {when} (ForexFactory red-folder). News ke aas-paas volatility tez ho sakti hai."
    try:
        return cached_swr("news_warning", 1800, _news_warning, wait=False)
    except Exception:
        return None
