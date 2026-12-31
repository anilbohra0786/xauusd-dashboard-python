# -*- coding: utf-8 -*-
# macro/dxy.py - DXY (dollar index) live value, cache ke saath.
from core.cache import cached_swr
from core.data_feed import fetch_bars


def get_dxy():
    """DXY live (60s cache). Na mile to None, dashboard rukta nahi."""
    def _dxy():
        db = fetch_bars("DXY", "1d")
        cur, prev = db[-1]["close"], db[-2]["close"]
        return {"value": round(cur, 2), "change_pct": round(100 * (cur - prev) / prev, 2)}
    try:
        return cached_swr("dxy", 60, _dxy, wait=False)
    except Exception:
        return None
