# -*- coding: utf-8 -*-
# levels/important_levels.py - Important support/resistance levels aur chart par dikhne wale levels.
from levels.pivots import pivots


def build_levels(tfs, price, all_obs, all_fvgs, smc, fib=None):
    """Important levels + pivots + chart par dikhne wale levels."""
    # levels + pivots
    daily = tfs.get("1d", {}).get("all", [])
    prev_day = None; today_bar = None
    for b in daily:
        if b["isOpen"]:
            today_bar = b
        else:
            prev_day = b
    piv = pivots(prev_day) if prev_day else None
    level_items = []
    def add_level(name, val):
        if val:
            level_items.append({"name": name, "value": round(val, 2),
                                "distance": round(val - price, 2)})
    if today_bar:
        add_level("Aaj ka High", today_bar["high"]); add_level("Aaj ka Low", today_bar["low"])
        add_level("Aaj ka Open", today_bar["open"])
    if prev_day:
        add_level("Kal ka High", prev_day["high"]); add_level("Kal ka Low", prev_day["low"])
        add_level("Kal ka Close", prev_day["close"])
    base25 = int(price // 25) * 25
    for k in range(-4, 5):
        add_level(f"Round {base25 + 25 * k}", base25 + 25 * k)
    if piv:
        for sysname, vals in piv.items():
            for k, v in vals.items():
                add_level(f"{sysname} {k}", v)
    for o in all_obs[:10]:
        add_level(f"{o['tf']} {'Bullish' if o['bias'] > 0 else 'Bearish'} OB", (o["top"] + o["bottom"]) / 2)
    for f in all_fvgs[:8]:
        add_level(f"{f['tf']} {'Bullish' if f['bias'] > 0 else 'Bearish'} FVG", (f["top"] + f["bottom"]) / 2)
    if fib:
        for lv in fib["levels"]:
            if lv["ratio"] not in (0.0, 1.0):
                add_level(f"Fib {lv['label']}", lv["value"])
    if "15m" in smc:
        add_level("Equilibrium (15m)", smc["15m"]["equilibrium"])
    for tf_ in smc:
        for e in smc[tf_].get("eq_levels", []):
            add_level(f"{tf_} {e['name']}", e["value"])
    # chart levels overlay
    chart_levels = []
    if today_bar:
        chart_levels += [{"name": "Aaj High", "value": round(today_bar["high"], 2)},
                         {"name": "Aaj Low", "value": round(today_bar["low"], 2)},
                         {"name": "Aaj Open", "value": round(today_bar["open"], 2)}]
    if prev_day:
        chart_levels += [{"name": "Kal High", "value": round(prev_day["high"], 2)},
                         {"name": "Kal Low", "value": round(prev_day["low"], 2)},
                         {"name": "Kal Close", "value": round(prev_day["close"], 2)}]
    chart_levels.append({"name": f"Round {base25}", "value": base25})
    chart_levels.append({"name": f"Round {base25 + 25}", "value": base25 + 25})
    resistance = sorted([x for x in level_items if x["distance"] > 0], key=lambda x: x["distance"])[:12]
    support = sorted([x for x in level_items if x["distance"] < 0], key=lambda x: -x["distance"])[:12]
    return piv, resistance, support, chart_levels
