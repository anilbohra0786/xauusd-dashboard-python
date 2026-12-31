# -*- coding: utf-8 -*-
# smc/eqh_eql.py - Equal Highs (EQH) / Equal Lows (EQL) pehchanna.

def is_equal_level(pivot_current, value, atr_value):
    """Purana pivot aur naya level takreeban barabar hain kya (0.1 ATR ke andar)?"""
    return (pivot_current is not None and atr_value is not None
            and abs(pivot_current - value) < 0.1 * atr_value)
