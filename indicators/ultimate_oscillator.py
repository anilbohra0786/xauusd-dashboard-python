# -*- coding: utf-8 -*-
# indicators/ultimate_oscillator.py - Ultimate Oscillator UO (9) aur uski indicator row.

def uo_row(bars):
    closes = [b["close"] for b in bars]
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    def uo(periods=(9, 18, 36)):
        vals = []
        for p in periods:
            bp = tr = 0.0
            for i in range(len(bars) - p, len(bars)):
                if i <= 0:
                    continue
                ll = min(lows[i], closes[i - 1]); hh = max(highs[i], closes[i - 1])
                bp += closes[i] - ll; tr += hh - ll
            vals.append(bp / tr if tr else 0.5)
        return 100 * (4 * vals[0] + 2 * vals[1] + vals[2]) / 7
    u = uo() if len(bars) > 37 else 50.0
    return ("UO(9)", u, "Bearish" if u > 70 else "Bullish" if u < 30 else "Neutral")
