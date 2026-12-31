# -*- coding: utf-8 -*-
# indicators/ema.py - EMA (Exponential Moving Average) calculation.

def ema_series(closes, period):
    if not closes:
        return []
    k = 2 / (period + 1)
    out = [closes[0]]
    for c in closes[1:]:
        out.append(out[-1] + k * (c - out[-1]))
    return out
