# -*- coding: utf-8 -*-
# smc/fvg.py - Fair Value Gap (3-candle gap) dhoondhna, jo abhi fill nahi hua.
from core.timeutil import close_time

def find_active_fvgs(tf, bars):
    """Abhi tak fill na hue FVG zones (aakhri 40 gaps mein se)."""
    n = len(bars)
    fvgs = []
    for i in range(2, n):
        if bars[i]["low"] > bars[i - 2]["high"]:
            fvgs.append({"bias": 1, "bottom": bars[i - 2]["high"], "top": bars[i]["low"],
                         "tf": tf, "idx": i, "time": close_time(bars[i], tf)})
        elif bars[i]["high"] < bars[i - 2]["low"]:
            fvgs.append({"bias": -1, "bottom": bars[i]["high"], "top": bars[i - 2]["low"],
                         "tf": tf, "idx": i, "time": close_time(bars[i], tf)})
    active_fvg = []
    for f in fvgs[-40:]:
        filled = any(bars[j]["low"] <= f["bottom"] if f["bias"] == 1 else bars[j]["high"] >= f["top"]
                     for j in range(f["idx"] + 1, n))
        if not filled:
            active_fvg.append(f)
    return active_fvg
