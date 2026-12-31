# -*- coding: utf-8 -*-
# indicators/williams_r.py - Williams %R (14) calculation aur uski indicator row.

def willr_row(bars):
    closes = [b["close"] for b in bars]
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    hh = max(highs[-14:]); ll = min(lows[-14:])
    willr = -100 * (hh - closes[-1]) / (hh - ll) if hh > ll else -50.0
    return ("WillR(14)", willr, "Bearish" if willr > -20 else "Bullish" if willr < -80 else "Neutral")
