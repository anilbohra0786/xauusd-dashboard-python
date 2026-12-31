# -*- coding: utf-8 -*-
# order_block/chart_data.py - Order Block Chart page ka extra data.
# Ye page main Chart page se ALAG hai (Anil, 31 Dec 2026): yahan
# keval SMC zones wala hisaab hai - structure trend, aakhri
# BOS/CHoCH, premium/discount, sabse paas ka order block, zinda
# zones (OB + FVG), EQH/EQL liquidity aur important levels.
# Asal SMC hisaab smc/ folder ka hai (smc_analyze); yahan usi
# result ko page ke chaar card, chart aur do neeche wale panel
# ke liye taiyaar kiya jata hai. Main chart ke purane fields
# (ob_table, eq_levels, events, premium_discount) waise ke waise
# bhi bheje jate hain, taaki main Chart page par koi asar na pade.

from datetime import datetime, timezone

from core.config import IST
from core.timeutil import close_time

# OB Chart par chart mein aakhri itni candles dikhti hain
# (slider nahi hai is page par - screenshot jaisa fix view).
OB_SHOWN_CANDLES = 120
# Zinda zones table mein price ke sabse paas ke itne zone;
# kul zinda zone isse zyada hon to page par saaf note aata hai.
OB_ZONE_TABLE_LIMIT = 14
# Chart par box banne wale zone (bheed na ho isliye paas wale).
OB_CHART_OB_LIMIT = 6
OB_CHART_FVG_LIMIT = 6

DISPLAY_TF = {"1d": "1D", "1w": "1W"}


def _ist(dt):
    return dt.astimezone(IST).strftime("%d %b %H:%M IST")


def span_label(days):
    """Asal candle span ko chhota Hinglish label: ~9 ghante,
    ~2.3 din, ~6 hafte, ~1.6 saal. Jhootha span kabhi nahi -
    ye pehli aur aakhri candle ke asal samay se banta hai."""
    if days is None or days <= 0:
        return "span kam hai"
    if days < 1:
        return "~%d ghante" % max(1, round(days * 24))
    if days < 14:
        txt = "%.1f" % days
        if txt.endswith(".0"):
            txt = txt[:-2]
        return "~%s din" % txt
    if days < 70:
        return "~%d hafte" % max(1, round(days / 7))
    if days < 365:
        return "~%d mahine" % max(1, round(days / 30.44))
    return "~%.1f saal" % (days / 365.25)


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


def _zone_row(price, layer, label, kind, bias, top, bottom,
              status, when, epoch):
    """Ek zinda zone (OB ya FVG) page ke liye. Distance zone ke
    beech se hai (+ matlab zone price ke uper, - matlab niche);
    price zone ke andar ho to inside=True saaf dikhta hai.
    Status Fresh/Tested hai (purana Touched = Tested)."""
    mid = (top + bottom) / 2
    dist = mid - price
    return {
        "layer": layer,               # "ob" ya "fvg" (tick checkbox)
        "label": label,               # "Bullish OB" / "Bearish FVG"
        "kind": kind,                 # Internal / Swing / FVG
        "bias": bias,
        "top": round(top, 2), "bottom": round(bottom, 2),
        "distance_pts": round(dist, 2),
        "distance_pct": round(dist / price * 100, 3) if price else None,
        "inside": bool(bottom <= price <= top),
        "status": "Tested" if status in ("Touched", "Tested") else "Fresh",
        "time": _ist(when) if when else None,
        "epoch": epoch,
    }


def _fvg_tested(fvg, bars):
    """FVG zinda hai matlab poora fill nahi hua; price gap ke
    andar aaya ho (par doosri taraf paar nahi) to Tested."""
    if not bars:
        return "Fresh"
    for b in bars[fvg["idx"] + 1:]:
        if b["low"] <= fvg["top"] and b["high"] >= fvg["bottom"]:
            return "Tested"
    return "Fresh"


def _break_row(tf, ev):
    """BOS/CHoCH event page ke liye: kind, disha, band candle ka
    close aur IST samay. Event ka epoch candle khulne ka samay
    hai, isliye samay candle band hone ka dikhaya jata hai."""
    text = ev["text"]
    opened = datetime.fromtimestamp(ev["epoch"], tz=timezone.utc)
    return {
        "text": text,
        "kind": "CHoCH" if "CHoCH" in text else "BOS",
        "scope": "Swing" if text.startswith("Swing") else "Internal",
        "bias": ev["bias"],
        "direction": "Bullish" if ev["bias"] > 0 else "Bearish",
        "level": ev["level"],
        "epoch": ev["epoch"],
        "time": _ist(close_time({"dt": opened}, tf)),
    }


def _bias_word(bias):
    return "Bullish" if bias > 0 else "Bearish" if bias < 0 else "Neutral"


def ob_chart_data(tf, price, smc, bars=None, chart_bars=None):
    """Order Block Chart page ka pura data ek timeframe ke liye.

    bars       = band candles jin par SMC hisaab hua hai
    chart_bars = chart par dikhne wali candles (jama history
                 samet, aakhri 500 tak) - candle count aur span
                 inhi ke asal samay se banta hai.
    """
    bars = bars or []
    chart_bars = chart_bars or bars
    candle_count = len(chart_bars)
    span_days = None
    if candle_count >= 2:
        span_days = (chart_bars[-1]["dt"] - chart_bars[0]["dt"]).total_seconds() / 86400
    last_closed = bars[-1] if bars else None

    # --- Structure trend: taaza internal structure pehle; wo
    # neutral ho to swing structure; dono neutral to NEUTRAL.
    internal_bias = smc["internal_bias"]
    swing_bias = smc["swing_bias"]
    if internal_bias:
        trend_bias, trend_source = internal_bias, "Internal structure (5)"
    elif swing_bias:
        trend_bias, trend_source = swing_bias, "Swing structure (50)"
    else:
        trend_bias, trend_source = 0, "Internal + Swing dono neutral"
    trend = ("BULLISH" if trend_bias > 0 else
             "BEARISH" if trend_bias < 0 else "NEUTRAL")

    # --- BOS/CHoCH breaks (haal ke pehle) ---
    breaks = [_break_row(tf, ev) for ev in smc.get("events_detail", [])]
    recent_breaks = list(reversed(breaks))[:6]
    last_break = recent_breaks[0] if recent_breaks else None

    # --- Premium / Discount: dealing range = pichhli 50 band
    # candles ka high/low (data kam ho to jitni hain utni).
    range_high, range_low = smc["range_high"], smc["range_low"]
    equilibrium = smc["equilibrium"]
    span = range_high - range_low
    pct = (price - range_low) / span * 100 if span else 50.0
    if pct >= 55:
        pd_zone = "Premium"
    elif pct <= 45:
        pd_zone = "Discount"
    else:
        pd_zone = "Equilibrium"

    # --- Zinda zones: OB (mitigated hat chuke) + FVG (fill hue
    # hat chuke), price ke sabse paas pehle. ---
    ob_zones = []
    for ob in smc["obs"]:
        epoch = None
        if bars and 0 <= ob.get("idx", -1) < len(bars):
            epoch = int(bars[ob["idx"]]["dt"].timestamp())
        ob_zones.append(_zone_row(
            price, "ob",
            ("Bullish" if ob["bias"] > 0 else "Bearish") + " OB",
            ob["kind"], ob["bias"], ob["top"], ob["bottom"],
            ob.get("status", "Fresh"), ob["time"], epoch))
    fvg_zones = []
    for f in smc["fvgs"]:
        epoch = None
        if bars and f.get("idx") is not None:
            start_idx = max(0, f["idx"] - 2)
            if start_idx < len(bars):
                epoch = int(bars[start_idx]["dt"].timestamp())
        fvg_zones.append(_zone_row(
            price, "fvg",
            ("Bullish" if f["bias"] > 0 else "Bearish") + " FVG",
            "FVG", f["bias"], f["top"], f["bottom"],
            _fvg_tested(f, bars), f["time"], epoch))
    by_distance = lambda z: abs(z["distance_pts"])
    ob_zones.sort(key=by_distance)
    fvg_zones.sort(key=by_distance)
    zones = sorted(ob_zones + fvg_zones, key=by_distance)
    nearest_ob = ob_zones[0] if ob_zones else None
    chart_zones = (ob_zones[:OB_CHART_OB_LIMIT] +
                   fvg_zones[:OB_CHART_FVG_LIMIT])

    # --- EQH/EQL liquidity: EQH keval price ke uper wala,
    # EQL keval price ke niche wala (paar ho chuka level
    # liquidity nahi raha). Chart ke liye sabse paas ke 2-2. ---
    eqh_above = sorted(
        ({"name": "EQH", "value": round(v, 2),
          "distance_pts": round(v - price, 2)}
         for n, v in smc["eq_levels"] if n == "EQH" and v > price),
        key=lambda e: e["distance_pts"])
    eql_below = sorted(
        ({"name": "EQL", "value": round(v, 2),
          "distance_pts": round(v - price, 2)}
         for n, v in smc["eq_levels"] if n == "EQL" and v < price),
        key=lambda e: -e["distance_pts"])

    return {
        "tf": tf,
        "display_tf": DISPLAY_TF.get(tf, tf),
        "candle_count": candle_count,
        "shown_count": min(OB_SHOWN_CANDLES, candle_count),
        "closed_count": len(bars),
        "span_label": span_label(span_days),
        "span_days": round(span_days, 2) if span_days is not None else None,
        "first_candle_ist": _ist(chart_bars[0]["dt"]) if chart_bars else None,
        "last_closed_ist": (_ist(close_time(last_closed, tf))
                            if last_closed else None),
        "last_close": round(last_closed["close"], 2) if last_closed else None,
        # Swing (50) ke liye band candles kam hain (jaise 1M) -
        # page par saaf note aayega, jhootha structure nahi.
        "swing_data_kam": len(bars) < 60,
        "structure": {
            "trend": trend,
            "bias": trend_bias,
            "source": trend_source,
            "internal": _bias_word(internal_bias),
            "swing": _bias_word(swing_bias),
        },
        "last_break": last_break,
        "recent_breaks": recent_breaks,
        # Chart par label ke liye haal ke 12 break (panel mein 6)
        "chart_breaks": list(reversed(breaks))[:12],
        "premium_discount": {
            "zone": pd_zone,
            "pct": round(pct, 1),
            "range_high": round(range_high, 2),
            "range_low": round(range_low, 2),
            "equilibrium": round(equilibrium, 2),
            "range_candles": min(50, len(bars)) if bars else 0,
        },
        "nearest_ob": nearest_ob,
        "zones": zones[:OB_ZONE_TABLE_LIMIT],
        "zones_total": len(zones),
        "chart_zones": chart_zones,
        "eq_chart": eqh_above[:2] + eql_below[:2],
        "eqh_above": eqh_above[0] if eqh_above else None,
        "eql_below": eql_below[0] if eql_below else None,
        "levels": {
            "resistance": {"value": round(range_high, 2),
                           "distance_pts": round(range_high - price, 2)},
            "support": {"value": round(range_low, 2),
                        "distance_pts": round(range_low - price, 2)},
        },
    }


def chart_extras(tf, price, smc, bars=None, chart_bars=None):
    """Ek timeframe ke liye Order Block Chart ke overlays ka data.
    Purane fields (main Chart page ke OB overlay ke liye) waise
    hi hain; naya ob_chart keval Order Block Chart page ka hai."""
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
        "ob_chart": ob_chart_data(tf, price, smc, bars, chart_bars),
    }
