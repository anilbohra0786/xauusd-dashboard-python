# -*- coding: utf-8 -*-
# indicators/atr.py - ATR (14) calculation aur uski indicator row.

def atr_row(bars):
    closes = [b["close"] for b in bars]
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    trs = [max(highs[i] - lows[i], abs(highs[i] - closes[i - 1]), abs(lows[i] - closes[i - 1]))
           for i in range(1, len(bars))]
    atr = sum(trs[:14]) / 14 if len(trs) >= 14 else (sum(trs) / len(trs) if trs else 0)
    for tr in trs[14:]:
        atr = (atr * 13 + tr) / 14
    return ("ATR (14)", atr, "Neutral")
