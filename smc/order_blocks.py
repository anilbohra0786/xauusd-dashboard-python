# -*- coding: utf-8 -*-
# smc/order_blocks.py - Order Blocks banana aur mitigation (Fresh/Touched) dekhna.

from core.timeutil import close_time


def make_ob(tf, bars, parsed_high, parsed_low, pivot, ob_bias, i, kind="Internal"):
    """Structure break par order block banao, na bane to None."""
    if pivot.bar_index is None:
        return None
    if ob_bias == -1:
        seg = parsed_high[pivot.bar_index:i]
        if not seg:
            return None
        idx = pivot.bar_index + seg.index(max(seg))
    else:
        seg = parsed_low[pivot.bar_index:i]
        if not seg:
            return None
        idx = pivot.bar_index + seg.index(min(seg))
    return {"top": parsed_high[idx], "bottom": parsed_low[idx],
            "bias": ob_bias, "tf": tf, "kind": kind, "idx": idx,
            "status": "Fresh",
            "time": close_time(bars[idx], tf)}


def keep_active_obs(obs, bar):
    """Jo OB mitigate/break ho gaya use hatao, chhooa gaya ho to Touched mark karo."""
    keep = []
    for ob in obs:
        if ob["bias"] == -1 and bar["high"] > ob["top"]:
            pass  # mitigated / breakout
        elif ob["bias"] == 1 and bar["low"] < ob["bottom"]:
            pass
        else:
            if ob["bottom"] <= bar["high"] and bar["low"] <= ob["top"]:
                ob["status"] = "Touched"
            keep.append(ob)
    return keep
