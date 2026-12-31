# -*- coding: utf-8 -*-
# indicators/vwap.py - VWAP (tick-volume weighted, UTC din anchor) calculation.
# 1w/1M par din-anchor ka matlab nahi, isliye wahan poore week/month ke
# daily bars ka tick-volume weighted VWAP banta hai (calendar series).

def vwap_series(bars):
    """Tick-volume VWAP, UTC din par anchor."""
    out = []
    cum_pv = cum_v = 0.0
    cur_day = None
    for b in bars:
        day = b["dt"].date()
        if day != cur_day:
            cur_day = day
            cum_pv = cum_v = 0.0
        vol = b.get("tickVolume", 0) or 0
        cum_pv += b["close"] * vol
        cum_v += vol
        out.append(cum_pv / cum_v if cum_v else b["close"])
    return out


def vwap_calendar_series(daily, label):
    """1w/1M chart ke liye: har week/month ka VWAP us period ke daily
    bars se (close x tickVolume). Calendar candles ke order mein list."""
    from core.data_feed import _period_start
    groups = {}
    for b in daily:
        groups.setdefault(_period_start(b["dt"], label), []).append(b)
    out = []
    for key in sorted(groups):
        pv = sum(b["close"] * (b.get("tickVolume") or 0) for b in groups[key])
        v = sum(b.get("tickVolume") or 0 for b in groups[key])
        out.append(pv / v if v else groups[key][-1]["close"])
    return out
