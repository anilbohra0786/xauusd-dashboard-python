# -*- coding: utf-8 -*-
# smc/structure.py - SMC structure: internal/swing BOS-CHoCH, bias, premium/discount (OB/FVG/EQH-EQL apni files se).
from core.config import IST
from core.timeutil import close_time
from smc.eqh_eql import is_equal_level
from smc.fvg import find_active_fvgs
from smc.order_blocks import keep_active_obs, make_ob


def _atr_series(bars, period=200):
    n = len(bars); tr = []
    for i, b in enumerate(bars):
        if i == 0:
            tr.append(b["high"] - b["low"])
        else:
            pc = bars[i - 1]["close"]
            tr.append(max(b["high"] - b["low"], abs(b["high"] - pc), abs(b["low"] - pc)))
    # history kam ho to period chhota kar lo (hosted dashboard jaisa)
    period = min(period, max(10, n // 3)) if n > 30 else max(5, n // 3)
    atr = [None] * n
    if n > period:
        atr[period] = sum(tr[1:period + 1]) / period
        for i in range(period + 1, n):
            atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period
    return atr

def smc_analyze(tf, bars):
    """Internal(5)/Swing(50) BOS-CHoCH, internal OB, EQH/EQL, FVG, premium/discount."""
    n = len(bars)
    atr = _atr_series(bars)
    parsed_high, parsed_low = [], []
    for i, b in enumerate(bars):
        hv = atr[i] is not None and (b["high"] - b["low"]) >= 2 * atr[i]
        parsed_high.append(b["low"] if hv else b["high"])
        parsed_low.append(b["high"] if hv else b["low"])
    highs = [b["high"] for b in bars]; lows = [b["low"] for b in bars]
    legs = {}
    def leg(size, i):
        cur = legs.get(size, 0)
        if i >= size:
            if highs[i - size] > max(highs[i - size + 1:i + 1]):
                cur = 0
            elif lows[i - size] < min(lows[i - size + 1:i + 1]):
                cur = 1
        legs[size] = cur
        return cur
    class Pivot:
        def __init__(self):
            self.current = None; self.crossed = False; self.bar_index = None
    swing_high, swing_low = Pivot(), Pivot()
    int_high, int_low = Pivot(), Pivot()
    eq_high, eq_low = Pivot(), Pivot()
    bias = {"internal": 0, "swing": 0}
    obs = []
    events = []  # (index, text)
    eq_levels = []
    def get_structure(size, i, kind):
        prev = legs.get(size, 0)
        cur = leg(size, i)
        change = cur - prev
        if change == 0 or i < size:
            return
        if change == 1:
            p = eq_low if kind == "eq" else int_low if kind == "internal" else swing_low
            if kind == "eq" and is_equal_level(p.current, lows[i - size], atr[i]):
                events.append((i, "Equal Lows (EQL)"))
                eq_levels.append(("EQL", lows[i - size]))
            p.current, p.crossed, p.bar_index = lows[i - size], False, i - size
        else:
            p = eq_high if kind == "eq" else int_high if kind == "internal" else swing_high
            if kind == "eq" and is_equal_level(p.current, highs[i - size], atr[i]):
                events.append((i, "Equal Highs (EQH)"))
                eq_levels.append(("EQH", highs[i - size]))
            p.current, p.crossed, p.bar_index = highs[i - size], False, i - size
    def store_ob(pivot, ob_bias, i, kind="Internal"):
        ob = make_ob(tf, bars, parsed_high, parsed_low, pivot, ob_bias, i, kind)
        if ob is None:
            return
        obs.insert(0, ob)
        del obs[60:]
    def display(internal, i):
        b = bars[i]; pc = bars[i - 1]["close"] if i else b["close"]
        key = "internal" if internal else "swing"
        label = "Internal" if internal else "Swing"
        p = int_high if internal else swing_high
        extra = (int_high.current != swing_high.current) if internal else True
        if p.current is not None and pc <= p.current < b["close"] and not p.crossed and extra:
            tag = "CHoCH" if bias[key] == -1 else "BOS"
            events.append((i, f"{label} Bullish {tag}"))
            p.crossed = True; bias[key] = 1
            store_ob(p, 1, i, label)
        p = int_low if internal else swing_low
        extra = (int_low.current != swing_low.current) if internal else True
        if p.current is not None and pc >= p.current > b["close"] and not p.crossed and extra:
            tag = "CHoCH" if bias[key] == 1 else "BOS"
            events.append((i, f"{label} Bearish {tag}"))
            p.crossed = True; bias[key] = -1
            store_ob(p, -1, i, label)
    for i in range(n):
        get_structure(50, i, "swing")
        get_structure(5, i, "internal")
        get_structure(3, i, "eq")
        display(True, i)
        display(False, i)
        obs = keep_active_obs(obs, bars[i])
    active_fvg = find_active_fvgs(tf, bars)
    # premium / discount: pichhle 50 candle ka range
    seg = bars[-50:] if n >= 50 else bars
    rng_high = max(b["high"] for b in seg); rng_low = min(b["low"] for b in seg)
    last_internal = next(((i, t) for i, t in reversed(events) if t.startswith("Internal")), None)
    last_swing = next(((i, t) for i, t in reversed(events) if t.startswith("Swing")), None)
    def fmt(ev):
        if not ev:
            return None
        i, t = ev
        return {"text": t, "time": close_time(bars[i], tf).astimezone(IST).strftime("%d %b %H:%M IST"),
                "level": round(bars[i]["close"], 2)}
    return {
        "tf": tf, "internal": fmt(last_internal), "swing": fmt(last_swing),
        "internal_bias": bias["internal"], "swing_bias": bias["swing"],
        "recent": [{"text": t, "time": close_time(bars[i], tf).astimezone(IST).strftime("%d %b %H:%M IST")}
                   for i, t in reversed(events[-12:])],
        # Order Block Chart ke BOS/CHoCH markers ke liye wahi events,
        # candle epoch + level + bias ke saath (chart par nishan lagta hai)
        "events_detail": [
            {"text": t, "epoch": int(bars[i]["dt"].timestamp()),
             "level": round(bars[i]["close"], 2),
             "bias": 1 if "Bullish" in t else -1 if "Bearish" in t else 0}
            for i, t in events[-24:] if "BOS" in t or "CHoCH" in t],
        "obs": obs, "fvgs": active_fvg, "eq_levels": eq_levels[-6:],
        "range_high": rng_high, "range_low": rng_low,
        "equilibrium": (rng_high + rng_low) / 2,
    }
