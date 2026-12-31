# -*- coding: utf-8 -*-
# strategies/common.py - Strategies ke common helper: PnL, SL-hit minute, direction ke shabd.
from datetime import timedelta

from core.timeutil import close_time


def pnl_points(direction, entry, exit_price):
    return (exit_price - entry) if direction > 0 else (entry - exit_price)

def sl_hit_time(bars1m, candle, tf, direction, sl):
    """Candle ke andar 1m bars se actual SL-hit minute dhoondo (candle-close nahi)."""
    if not bars1m:
        return close_time(candle, tf)
    start, end = candle["dt"], close_time(candle, tf)
    for m in bars1m:
        if start <= m["dt"] < end:
            if (direction > 0 and m["low"] <= sl) or (direction < 0 and m["high"] >= sl):
                return m["dt"] + timedelta(minutes=1)
    return close_time(candle, tf)

def dir_word(strategy, direction):
    if strategy.startswith("ST "):
        return "BUY" if direction > 0 else "SELL"
    return "LONG" if direction > 0 else "SHORT"
