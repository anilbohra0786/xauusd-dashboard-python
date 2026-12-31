# -*- coding: utf-8 -*-
# supertrend/st_10_2.py - Supertrend setting (10, 2) alag se: iski line, last signal aur trades.

from supertrend.base import calculate, trades_for_setting

PERIOD = 10
MULT = 2
NAME = "ST (10, 2)"


def line(bars):
    """Har candle par (direction, value): direction +1 BUY / -1 SELL."""
    return calculate(bars, PERIOD, MULT)


def last(bars):
    """Aakhri closed candle ka (direction, value), na mile to None."""
    return next((s for s in reversed(line(bars)) if s), None)


def trades(tf, bars):
    """Is setting ke closed trades + open position (flip par exit + naya entry)."""
    return trades_for_setting(tf, bars, PERIOD, MULT)
