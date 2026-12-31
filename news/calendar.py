# -*- coding: utf-8 -*-
# news/calendar.py - ForexFactory calendar aur Market View ke liye news warning.
# Calendar mein USD red-folder (High) ke saath Medium aur khaas Low events
# (jaise Unemployment Claims - ForexFactory use Low deta hai, phir bhi gold
# ke liye khaas hai) bhi dikhte hain, har event ke saath uska asal impact
# label, taaki Low ko red-folder na samjha jaye. Feed fail ho to retry,
# phir pichhla sahi calendar (cache) aur saaf note - khaali chup-chaap nahi.
import json
import threading
import time
from datetime import datetime, timedelta

from core.cache import cached_swr
from core.config import FF_CALENDAR_URL, IST
from core.data_feed import http_get

# Low impact hote hue bhi gold ke liye khaas USD events
KEY_LOW_EVENTS = ("unemployment claims", "initial jobless", "continuing jobless",
                  "jobless claims")

_last_good = {"events": None, "at": None}   # aakhri sahi calendar (cache)
_lock = threading.Lock()


def _fetch_feed(attempts=2):
    """ForexFactory feed, fail ho to chhote gap ke saath retry."""
    last_err = None
    for attempt in range(attempts):
        try:
            data = json.loads(http_get(FF_CALENDAR_URL, timeout=7)
                              .decode("utf-8", "replace"))
            if isinstance(data, list) and data:
                return data
            last_err = RuntimeError("calendar feed khaali aaya")
        except Exception as e:
            last_err = e
        if attempt < attempts - 1:
            time.sleep(1 + attempt)
    raise last_err


def _wanted(ev):
    if ev.get("country") != "USD":
        return False
    impact = ev.get("impact") or ""
    if impact in ("High", "Medium"):
        return True
    title = (ev.get("title") or "").lower()
    return any(k in title for k in KEY_LOW_EVENTS)


def _parse_events(ff, now):
    events = []
    for ev in ff:
        if not _wanted(ev):
            continue
        try:
            dt = datetime.fromisoformat(ev["date"]).astimezone(IST)
        except Exception:
            continue
        if now - timedelta(hours=6) <= dt <= now + timedelta(days=4):
            events.append({"title": ev.get("title"),
                           "time_ist": dt.strftime("%d %b %H:%M IST"),
                           "impact": ev.get("impact") or "-",
                           "forecast": ev.get("forecast") or "-",
                           "previous": ev.get("previous") or "-",
                           "_dt": dt})
    events.sort(key=lambda x: x["_dt"])
    for e in events:
        del e["_dt"]
    return events


def build_calendar():
    """ForexFactory USD calendar: High + Medium + khaas Low (IST time).

    Wapas (events, note): feed mil jaye to note None; feed fail ho aur
    pichhla sahi calendar cache mein ho to wahi events + note; kuch bhi
    na mile to khaali list + saaf note (chup-chaap khaali nahi)."""
    now = datetime.now(IST)
    try:
        events = _parse_events(_fetch_feed(), now)
        with _lock:
            _last_good["events"] = events
            _last_good["at"] = now
        return events, None
    except Exception:
        with _lock:
            cached, at = _last_good["events"], _last_good["at"]
        if cached:
            return cached, ("ForexFactory calendar abhi load nahi hua - "
                            "pichhla sahi calendar dikha raha hu (%s wala)."
                            % at.strftime("%d %b %H:%M IST"))
        return [], ("ForexFactory calendar load nahi hua (feed se jawab "
                    "nahi aaya) - thodi der mein News Retry dabao.")


def get_news_warning():
    """Market View ke liye agli khaas USD news ki chetaavni (30 min cache)."""
    def _news_warning():
        ff = _fetch_feed()
        now = datetime.now(IST)
        upcoming = []
        for ev in ff:
            if _wanted(ev):
                dt = datetime.fromisoformat(ev["date"]).astimezone(IST)
                if dt >= now:
                    upcoming.append((dt, ev.get("title"), ev.get("impact")))
        if not upcoming:
            return "Agle kuch din mein koi khaas USD news nahi hai."
        dt, title, impact = min(upcoming)
        mins = int((dt - now).total_seconds() // 60)
        when = f"{mins} min mein" if mins < 120 else dt.strftime("%d %b %H:%M IST")
        tag = "ForexFactory red-folder" if impact == "High" else \
            "ForexFactory %s impact" % (impact or "-")
        return f"⚠️ {title} — {when} ({tag}). News ke aas-paas volatility tez ho sakti hai."
    try:
        return cached_swr("news_warning", 1800, _news_warning, wait=False)
    except Exception:
        return None
