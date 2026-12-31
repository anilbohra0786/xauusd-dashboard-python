# -*- coding: utf-8 -*-
# indicators/stoch_rsi.py - Stochastic RSI (14) calculation aur uski indicator row.
from indicators.rsi import rsi_series

def stoch_rsi_row(bars):
    closes = [b["close"] for b in bars]
    rs = rsi_series(closes, 14)
    if len(rs) >= 14:
        w = rs[-14:]
        srsi = (rs[-1] - min(w)) / (max(w) - min(w)) if max(w) > min(w) else 0.5
    else:
        srsi = 0.5
    return ("STOCH RSI (14)", srsi, "Bearish" if srsi > 0.8 else "Bullish" if srsi < 0.2 else "Neutral")
