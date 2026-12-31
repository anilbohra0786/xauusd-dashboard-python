# -*- coding: utf-8 -*-
# indicators/technical.py - Technical Summary ki 8 rows ek saath jodna (har indicator apni file se).

from indicators.adx import adx_row
from indicators.atr import atr_row
from indicators.roc import roc_row
from indicators.rsi import rsi_row
from indicators.stoch import stoch_row
from indicators.stoch_rsi import stoch_rsi_row
from indicators.ultimate_oscillator import uo_row
from indicators.williams_r import willr_row


# Har indicator ko kam se kam kitni band candles chahiye. Isse kam ho
# (jaise 1M par ~19 monthly candles) to galat/default value ki jagah
# "Data kam" dikhta hai.
_MIN_BARS = {"RSI (14)": 15, "ATR (14)": 15, "STOCH(9,6)": 14,
             "STOCH RSI (14)": 28, "ADX(9)": 19, "UO(9)": 37,
             "ROC(12)": 13, "WillR(14)": 14}

def technical_rows(bars):
    """Wahi 8 rows, wahi order: RSI, ATR, STOCH, STOCH RSI, ADX, UO, ROC, WillR."""
    rows = [rsi_row(bars), atr_row(bars), stoch_row(bars), stoch_rsi_row(bars),
            adx_row(bars), uo_row(bars), roc_row(bars), willr_row(bars)]
    return [(name, None, "Data kam") if len(bars) < _MIN_BARS.get(name, 0)
            else (name, val, action) for name, val, action in rows]
