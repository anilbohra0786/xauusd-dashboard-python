# -*- coding: utf-8 -*-
# supertrend/st_20_3.py - Supertrend setting (20, 3) alag se: iski line, last signal aur trades.

from supertrend.base import calculate, trades_for_setting

PERIOD = 20
MULT = 3
NAME = "ST (20, 3)"


def line(bars):
    """Har candle par (direction, value): direction +1 BUY / -1 SELL."""
    return calculate(bars, PERIOD, MULT)


def last(bars):
    """Aakhri closed candle ka (direction, value), na mile to None."""
    return next((s for s in reversed(line(bars)) if s), None)


def trades(tf, bars):
    """Is setting ke closed trades + open position (flip par exit + naya entry)."""
    return trades_for_setting(tf, bars, PERIOD, MULT)
