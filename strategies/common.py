# -*- coding: utf-8 -*-
# strategies/common.py - Strategies ke common helper: PnL, SL-hit minute, direction ke shabd.
from core.config import TF_MIN
from core.timeutil import close_time


def pnl_points(direction, entry, exit_price):
    return (exit_price - entry) if direction > 0 else (entry - exit_price)

def sl_hit_time(sub_bars, candle, tf, direction, sl):
    """Candle ke andar asal SL-hit minute dhoondo (candle-close nahi).

    sub_bars: {1: 1m bars, 5: 5m bars, 15: 15m bars} (purani list bhi
    chalegi = keval 1m). Sabse bareek (1m) bars pehle - biquote par 1m
    keval ~5 ghante milta hai, isliye jama history wale 1m bars aate hain
    (core/data_feed.py); jahan 1m na mile wahan 5m/15m sub-candle se sabse
    paas ka minute, taaki purana EXIT bhi candle-close par na gire.
    Hit wala minute = us sub-candle ka start minute (hit usi minute ke
    andar hua tha). Kuch na mile to candle-close (aakhri fallback)."""
    if isinstance(sub_bars, (list, tuple)):
        sub_bars = {1: list(sub_bars)}
    tf_min = TF_MIN.get(tf, 0)
    start, end = candle["dt"], close_time(candle, tf)
    for res in (1, 5, 15):
        if res >= tf_min:
            continue
        bars = (sub_bars or {}).get(res) or []
        for m in bars:
            if m["dt"] >= end:
                break          # bars time order mein hain
            if m["dt"] >= start:
                if (direction > 0 and m["low"] <= sl) or \
                   (direction < 0 and m["high"] >= sl):
                    return m["dt"]
    return end

def dir_word(strategy, direction):
    if strategy.startswith("ST "):
        return "BUY" if direction > 0 else "SELL"
    return "LONG" if direction > 0 else "SHORT"
