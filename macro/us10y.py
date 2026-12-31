# -*- coding: utf-8 -*-
# macro/us10y.py - US 10Y yield (FRED daily, na mile to US Treasury fallback).
import re
from datetime import datetime, timedelta

from core.cache import cached_swr
from core.config import FRED_DGS10_URL, TREASURY_YIELD_URL, UTC
from core.data_feed import http_get


def get_us10y():
    """US 10Y yield, FRED daily (6h cache), na mile to US Treasury fallback."""
    def _us10y():
        # Pehle FRED (DGS10), na mile to US Treasury daily par yield (wahi 10Y)
        try:
            cosd = (datetime.now(UTC) - timedelta(days=45)).strftime("%Y-%m-%d")
            txt = http_get(f"{FRED_DGS10_URL}&cosd={cosd}", timeout=10).decode("utf-8", "replace")
            rows = [ln.split(",") for ln in txt.strip().splitlines()[1:] if "," in ln and ln.split(",")[1] not in (".", "")]
            (d1, v1), (d2, v2) = rows[-2], rows[-1]
            return {"value": round(float(v2), 2), "date": d2, "source": "FRED",
                    "change_bps": round((float(v2) - float(v1)) * 100)}
        except Exception:
            pass
        xml = http_get(TREASURY_YIELD_URL, timeout=12).decode("utf-8", "replace")
        vals = re.findall(r"<BC_10YEAR>([\d.]+)</BC_10YEAR>(?:(?!</BC_10YEAR>).)*?<NEW_DATE>(\d{2})-(\d{2})-(\d{4})</NEW_DATE>", xml, re.S)
        pairs = [(m, d, y, v) for v, m, d, y in vals]
        (m1, dd1, y1, v1), (m2, dd2, y2, v2) = pairs[-2], pairs[-1]
        return {"value": round(float(v2), 2), "date": f"{y2}-{m2}-{dd2}", "source": "US Treasury",
                "change_bps": round((float(v2) - float(v1)) * 100)}
    try:
        return cached_swr("us10y", 21600, _us10y, wait=False)
    except Exception:
        return None
