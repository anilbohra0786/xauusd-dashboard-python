# -*- coding: utf-8 -*-
# indicators/rsi.py - RSI (14) calculation aur uski indicator row.

def rsi_series(closes, period=14):
    if len(closes) <= period:
        return []
    gains = losses = 0.0
    for i in range(1, period + 1):
        d = closes[i] - closes[i - 1]
        gains += max(d, 0); losses += max(-d, 0)
    gains /= period; losses /= period
    out = [100.0 if losses == 0 else 100 - 100 / (1 + gains / losses)]
    for i in range(period + 1, len(closes)):
        d = closes[i] - closes[i - 1]
        gains = (gains * (period - 1) + max(d, 0)) / period
        losses = (losses * (period - 1) + max(-d, 0)) / period
        out.append(100.0 if losses == 0 else 100 - 100 / (1 + gains / losses))
    return out

def rsi_row(bars):
    closes = [b["close"] for b in bars]
    rs = rsi_series(closes, 14)
    rsi = rs[-1] if rs else 50.0
    return ("RSI (14)", rsi, "Bearish" if rsi > 70 else "Bullish" if rsi < 30 else "Neutral")
