# -*- coding: utf-8 -*-
# order_block/chart_data.py - Order Block Chart page ka extra data.
# Chart ki candles/overlay lines dashboard.py pehle se bhejta hai;
# yahan usi timeframe ke active order blocks ki table, EQH/EQL
# liquidity lines, BOS/CHoCH markers aur premium/discount zone
# banta hai. Asal SMC hisaab smc/ folder ka hai (smc_analyze).

from core.config import IST


def ob_table_rows(tf, price, obs, limit=12):
    """Active OB table: type, timeframe, price range, price se
    distance points/%, Fresh ya Touched (mitigated wale active
    list se pehle hi hat jate hain, isliye table mein keval
    zinda zone aate hain). Distance zone ke beech (mid) se hai,
    SMC + Levels page jaisa hi."""
    rows = []
    for ob in obs:
        mid = (ob["top"] + ob["bottom"]) / 2
        dist = mid - price
        rows.append({
            "tf": tf, "kind": ob["kind"],
            "type": "Bullish" if ob["bias"] > 0 else "Bearish",
            "bias": ob["bias"],
            "top": round(ob["top"], 2), "bottom": round(ob["bottom"], 2),
            "distance_pts": round(dist, 2),
            "distance_pct": round(dist / price * 100, 3) if price else None,
            "status": ob.get("status", "Fresh"),
            "time": ob["time"].astimezone(IST).strftime("%d %b %H:%M IST"),
        })
    rows.sort(key=lambda r: abs(r["distance_pts"]))
    return rows[:limit]


def chart_extras(tf, price, smc):
    """Ek timeframe ke liye Order Block Chart ke overlays ka data:
    OB table, EQH/EQL lines, BOS/CHoCH markers, premium/discount."""
    return {
        "ob_table": ob_table_rows(tf, price, smc["obs"]),
        "eq_levels": [{"name": name, "value": round(value, 2)}
                      for name, value in smc["eq_levels"]],
        "events": smc.get("events_detail", []),
        "premium_discount": {
            "range_high": round(smc["range_high"], 2),
            "range_low": round(smc["range_low"], 2),
            "equilibrium": round(smc["equilibrium"], 2),
            "zone": "Premium" if price > smc["equilibrium"] else "Discount",
        },
    }
