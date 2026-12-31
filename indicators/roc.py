# -*- coding: utf-8 -*-
# indicators/roc.py - ROC (12) calculation aur uski indicator row.

def roc_row(bars):
    closes = [b["close"] for b in bars]
    roc = 100 * (closes[-1] - closes[-13]) / closes[-13] if len(closes) > 12 else 0.0
    return ("ROC(12)", roc, "Bullish" if roc > 0.5 else "Bearish" if roc < -0.5 else "Neutral")
