# -*- coding: utf-8 -*-
# supertrend/base.py - Supertrend ki common calculation (chaaro settings yahi use karti hain) + ek setting ke trades.
from core.timeutil import close_time


def calculate(bars, period, mult):
    """TradingView-style Supertrend: (direction, value) per bar, direction +1 BUY / -1 SELL."""
    n = len(bars)
    tr = []
    for i, b in enumerate(bars):
        if i == 0:
            tr.append(b["high"] - b["low"])
        else:
            pc = bars[i - 1]["close"]
            tr.append(max(b["high"] - b["low"], abs(b["high"] - pc), abs(b["low"] - pc)))
    atr = [None] * n
    if n > period:
        atr[period] = sum(tr[1:period + 1]) / period
        for i in range(period + 1, n):
            atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period
    out = [None] * n
    final_upper = final_lower = None
    direction = 1
    for i, b in enumerate(bars):
        if atr[i] is None:
            continue
        hl2 = (b["high"] + b["low"]) / 2
        basic_upper = hl2 + mult * atr[i]
        basic_lower = hl2 - mult * atr[i]
        if final_upper is None:
            final_upper, final_lower = basic_upper, basic_lower
        else:
            pc = bars[i - 1]["close"]
            final_upper = basic_upper if (basic_upper < final_upper or pc > final_upper) else final_upper
            final_lower = basic_lower if (basic_lower > final_lower or pc < final_lower) else final_lower
        if direction == 1 and b["close"] < final_lower:
            direction = -1
        elif direction == -1 and b["close"] > final_upper:
            direction = 1
        out[i] = (direction, final_lower if direction == 1 else final_upper)
    return out

def trades_for_setting(tf, bars, period, mult):
    """Ek Supertrend setting ke trades + open position. Flip = purana exit + naya entry."""
    name = "ST (%s, %s)" % (period, mult)
    st = calculate(bars, period, mult)
    trades, opens = [], []
    cur = None  # dict direction, entry, entry_time
    for i, b in enumerate(bars):
        if st[i] is None:
            continue
        d = st[i][0]
        if cur is None:
            cur = {"direction": d, "entry": b["close"], "entry_time": close_time(b, tf)}
        elif d != cur["direction"]:
            t = close_time(b, tf)
            trades.append({"strategy": name, "tf": tf, "direction": cur["direction"],
                           "entry": cur["entry"], "entry_time": cur["entry_time"],
                           "exit": b["close"], "exit_time": t, "reason": "Flip"})
            cur = {"direction": d, "entry": b["close"], "entry_time": t}
    if cur:
        last_st = next((s for s in reversed(st) if s), None)
        opens.append({"strategy": name, "tf": tf, "direction": cur["direction"],
                      "entry": cur["entry"], "entry_time": cur["entry_time"],
                      "sl": last_st[1] if last_st else None})
    return trades, opens
