# -*- coding: utf-8 -*-
# strategies/vwap_strategy.py - VWAP Reversal strategy: entry rules, trailing SL, SL/reversal exit.
from core.timeutil import close_time
from indicators.vwap import vwap_series
from strategies.common import sl_hit_time


def vwap_trades(tf, bars, sub_bars=None):
    """VWAP Reversal: entry rules + trailing SL, exit SL/reversal par."""
    trades, opens = [], []
    vw = vwap_series(bars)
    pos = 0; sl = None; entry = None; entry_time = None; hi_ref = lo_ref = None
    for i in range(1, len(bars)):
        b, pb = bars[i], bars[i - 1]
        if pos == 1 and b["low"] <= sl:
            trades.append({"strategy": "VWAP", "tf": tf, "direction": 1, "entry": entry,
                           "entry_time": entry_time, "exit": sl,
                           "exit_time": sl_hit_time(sub_bars, b, tf, 1, sl), "reason": "Trailing SL"})
            pos = 0
        elif pos == -1 and b["high"] >= sl:
            trades.append({"strategy": "VWAP", "tf": tf, "direction": -1, "entry": entry,
                           "entry_time": entry_time, "exit": sl,
                           "exit_time": sl_hit_time(sub_bars, b, tf, -1, sl), "reason": "Trailing SL"})
            pos = 0
        elif pos == 1 and b["close"] > hi_ref:
            hi_ref = b["high"]; sl = max(sl, pb["low"])
        elif pos == -1 and b["close"] < lo_ref:
            lo_ref = b["low"]; sl = min(sl, pb["high"])
        long_cond = b["close"] > vw[i] and pb["close"] > vw[i - 1] and b["close"] > pb["high"]
        short_cond = b["close"] < vw[i] and pb["close"] < vw[i - 1] and b["close"] < pb["low"]
        if long_cond and pos != 1:
            if pos == -1:
                trades.append({"strategy": "VWAP", "tf": tf, "direction": -1, "entry": entry,
                               "entry_time": entry_time, "exit": b["close"],
                               "exit_time": close_time(b, tf), "reason": "Reversal"})
            pos = 1; entry = b["close"]; entry_time = close_time(b, tf)
            sl = pb["low"]; hi_ref = b["high"]
        elif short_cond and pos != -1:
            if pos == 1:
                trades.append({"strategy": "VWAP", "tf": tf, "direction": 1, "entry": entry,
                               "entry_time": entry_time, "exit": b["close"],
                               "exit_time": close_time(b, tf), "reason": "Reversal"})
            pos = -1; entry = b["close"]; entry_time = close_time(b, tf)
            sl = pb["high"]; lo_ref = b["low"]
    if pos != 0:
        opens.append({"strategy": "VWAP", "tf": tf, "direction": pos,
                      "entry": entry, "entry_time": entry_time, "sl": sl})
    return trades, opens
