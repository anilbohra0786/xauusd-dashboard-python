# -*- coding: utf-8 -*-
# indicators/stoch.py - Stochastic (9,6) calculation aur uski indicator row.

def stoch_row(bars):
    closes = [b["close"] for b in bars]
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    ks = []
    for i in range(8, len(bars)):
        hh = max(highs[i - 8:i + 1]); ll = min(lows[i - 8:i + 1])
        ks.append(100 * (closes[i] - ll) / (hh - ll) if hh > ll else 50.0)
    stoch = sum(ks[-6:]) / len(ks[-6:]) if ks else 50.0
    return ("STOCH(9,6)", stoch, "Bearish" if stoch > 80 else "Bullish" if stoch < 20 else "Neutral")
