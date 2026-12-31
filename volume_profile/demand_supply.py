# -*- coding: utf-8 -*-
# volume_profile/demand_supply.py - Tick-volume profile se demand (niche) / supply (uper)
# zones aur POC. Ye estimate hai, spot gold ke exact pending orders nahi hain.
from datetime import datetime

from core.config import IST


def volume_profile(bars, bin_size):
    """Tick-volume profile: POC + demand (niche) / supply (uper) zones. Estimate hai."""
    if not bars:
        return None
    buckets = {}
    total = 0.0
    for b in bars:
        mid = (b["high"] + b["low"] + b["close"]) / 3
        key = int(mid // bin_size) * bin_size
        buckets[key] = buckets.get(key, 0) + (b.get("tickVolume") or 0)
        total += b.get("tickVolume") or 0
    if total <= 0:
        return None
    zones = [{"from": k, "to": k + bin_size, "share": round(100 * v / total, 1)}
             for k, v in buckets.items()]
    poc = max(zones, key=lambda z: z["share"])
    return {"poc": poc, "zones": sorted(zones, key=lambda z: -z["share"])[:14]}


def build_demand_supply(tfs, today):
    """Intraday + ~30 din ka tick-volume profile (estimate, exact pending orders nahi)."""
    # demand / supply
    bars5 = tfs.get("5m", {}).get("all", [])
    ist_midnight = datetime.combine(today, datetime.min.time(), tzinfo=IST)
    intraday = [b for b in bars5 if b["dt"] >= ist_midnight]
    bars1h = tfs.get("1h", {}).get("all", [])
    demand_supply = {"intraday": volume_profile(intraday, 5),
                     "month": volume_profile(bars1h[-720:], 10)}
    return demand_supply
