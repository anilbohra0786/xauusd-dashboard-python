# -*- coding: utf-8 -*-
# levels/fibonacci.py - Fibonacci Retracement levels.
# Recent bade swing high/low se retracement: 0 (swing low), 0.236, 0.382,
# 0.5, 0.618, 0.786, 1 (swing high). Photo example jaisa hi convention hai:
# 1 = swing high, 0 = swing low, beech ke levels range ke hisse hain.
from core.config import IST

# (ratio, line ka rang) - photo jaise rang: 0.786 cyan, 0.618 teal, 0.5 green
FIB_LEVELS = [
    (1.0, "#9aa4b2"),
    (0.786, "#22b8cf"),
    (0.618, "#0ca678"),
    (0.5, "#37b24d"),
    (0.382, "#94d82d"),
    (0.236, "#f0b90b"),
    (0.0, "#e8590c"),
]

# Swing chunna: 1h ki pichhli 48 band candles (~2 trading din) ka sabse
# uncha high aur sabse neecha low - recent bada swing, levels price ke
# paas rehte hain. 1h na mile to 4h ki pichhli 12, phir 1d ki 14.
_SWING_SOURCES = [("1h", 48), ("4h", 12), ("1d", 14)]


def _label(ratio):
    if ratio in (0.0, 1.0):
        return str(int(ratio))
    return ("%.3f" % ratio).rstrip("0")


def build_fibonacci(tfs, price):
    """Recent bade swing se Fibonacci retracement levels banao.

    Return dict: swing high/low (price + IST time), direction, aur levels
    ki list (ratio, price, current price se doori, sabse paas wala flag).
    Data na mile to None.
    """
    bars = None
    swing_tf = None
    lookback = None
    for tf, count in _SWING_SOURCES:
        closed = tfs.get(tf, {}).get("closed", [])
        if len(closed) >= 10:
            bars = closed[-count:]
            swing_tf = tf
            lookback = len(bars)
            break
    if not bars or not price:
        return None
    high_bar = max(bars, key=lambda b: b["high"])
    low_bar = min(bars, key=lambda b: b["low"])
    swing_high = high_bar["high"]
    swing_low = low_bar["low"]
    rng = swing_high - swing_low
    if rng <= 0:
        return None
    # Pehle high aaya phir low = down move ka retracement (bounce ke levels),
    # pehle low phir high = up move ka retracement (pullback ke levels).
    down_move = high_bar["dt"] < low_bar["dt"]
    levels = []
    for ratio, color in FIB_LEVELS:
        value = swing_low + ratio * rng
        levels.append({
            "ratio": ratio,
            "label": _label(ratio),
            "value": round(value, 2),
            "distance": round(value - price, 2),
            "color": color,
            "nearest": False,
        })
    nearest = min(levels, key=lambda x: abs(x["distance"]))
    nearest["nearest"] = True
    above = [x for x in levels if x["distance"] > 0]
    below = [x for x in levels if x["distance"] < 0]
    return {
        "swing_tf": swing_tf,
        "lookback_bars": lookback,
        "direction": "down" if down_move else "up",
        "direction_text": ("Down move ka retracement (high pehle, low baad mein)"
                           if down_move else
                           "Up move ka retracement (low pehle, high baad mein)"),
        "swing_high": round(swing_high, 2),
        "swing_high_time": high_bar["dt"].astimezone(IST).strftime("%d %b %Y %H:%M IST"),
        "swing_low": round(swing_low, 2),
        "swing_low_time": low_bar["dt"].astimezone(IST).strftime("%d %b %Y %H:%M IST"),
        "range": round(rng, 2),
        "levels": levels,
        "nearest": nearest,
        "above": min(above, key=lambda x: x["distance"]) if above else None,
        "below": max(below, key=lambda x: x["distance"]) if below else None,
    }
