# -*- coding: utf-8 -*-
# strategies/session_strategy.py - Forex Sessions strategy: first candle breakout, trailing SL, live SL exit.
from core.config import SESSIONS
from core.timeutil import close_time
from sessions.sessions import in_session
from strategies.common import sl_hit_time


def session_trades(tf, bars, sub_bars=None):
    """Forex Sessions: first candle H/L breakout, max 1 long + 1 short, trailing SL."""
    trades, opens = [], []
    for name, start, end in SESSIONS:
        pos = 0; trail = None; hi_ref = lo_ref = None
        entry = None; entry_time = None
        first_high = first_low = None
        long_taken = short_taken = False
        prev_in = False
        for i, b in enumerate(bars):
            in_sess = in_session(b["dt"].hour, start, end)
            is_new = in_sess and not prev_in
            if pos == 1:
                if b["low"] <= trail:
                    trades.append({"strategy": f"{name} Session", "tf": tf, "direction": 1,
                                   "entry": entry, "entry_time": entry_time,
                                   "exit": trail, "exit_time": sl_hit_time(sub_bars, b, tf, 1, trail), "reason": "Trailing SL"})
                    pos = 0
                elif b["close"] > hi_ref:
                    hi_ref = b["high"]
                    if i:
                        trail = max(trail, bars[i - 1]["low"])
            elif pos == -1:
                if b["high"] >= trail:
                    trades.append({"strategy": f"{name} Session", "tf": tf, "direction": -1,
                                   "entry": entry, "entry_time": entry_time,
                                   "exit": trail, "exit_time": sl_hit_time(sub_bars, b, tf, -1, trail), "reason": "Trailing SL"})
                    pos = 0
                elif b["close"] < lo_ref:
                    lo_ref = b["low"]
                    if i:
                        trail = min(trail, bars[i - 1]["high"])
            if is_new:
                first_high, first_low = b["high"], b["low"]
                long_taken = short_taken = False
            elif in_sess and pos == 0 and i and first_high is not None:
                if not long_taken and b["close"] > first_high:
                    long_taken = True; pos = 1
                    trail = bars[i - 1]["low"]; hi_ref = b["high"]
                    entry = b["close"]; entry_time = close_time(b, tf)
                elif not short_taken and b["close"] < first_low:
                    short_taken = True; pos = -1
                    trail = bars[i - 1]["high"]; lo_ref = b["low"]
                    entry = b["close"]; entry_time = close_time(b, tf)
            prev_in = in_sess
        if pos != 0:
            opens.append({"strategy": f"{name} Session", "tf": tf, "direction": pos,
                          "entry": entry, "entry_time": entry_time, "sl": trail})
    return trades, opens
