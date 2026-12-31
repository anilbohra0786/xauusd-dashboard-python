# -*- coding: utf-8 -*-
# order_block/board.py - Live Order Block Board ka score hisaab.
# XAUUSD ek hi symbol hai, isliye board timeframe-wise hai (3m-1M,
# kul 10 timeframe). Har timeframe ka net score -100..+100:
#   SMC internal bias  bullish +30 / bearish -30 / none 0
#   SMC swing bias     bullish +15 / bearish -15 / none 0
#   Supertrend chaaro  (BUY-SELL)/available settings x 25
#                      (data-kam setting ginti mein nahi aati,
#                      denominator utni hi settings jitni available)
#   EMA 9/21/50/200    (price-uper count - niche count)/4 x 15
#   Nearest active OB  bullish OB bearish se paas +15,
#                      bearish paas -15, ek hi taraf OB ho to
#                      usi taraf 15, koi active OB na ho to 0
# Net > +10 Bullish, < -10 Bearish, beech mein Neutral/Choppy.
# Strength = abs(net) round karke. Data kam ho to saaf note,
# jhootha number kabhi nahi.

from core.config import IST, TIMEFRAMES
from core.timeutil import close_time

# Board par dikhne wala timeframe naam (andar ka label waisa hi hai)
DISPLAY_TF = {"1d": "1D", "1w": "1W"}


def _bias_word(bias):
    return "Bullish" if bias > 0 else "Bearish" if bias < 0 else "None"


def _ob_distance(price, ob):
    """Price se OB zone ke kinare tak ki doori (points).
    Price zone ke andar ho to doori 0."""
    if ob["bottom"] <= price <= ob["top"]:
        return 0.0
    return min(abs(price - ob["top"]), abs(price - ob["bottom"]))


def nearest_obs(price, obs):
    """Nearest bullish aur bearish active OB (doori points + % ke saath)."""
    out = {}
    for bias, key in ((1, "bullish"), (-1, "bearish")):
        cands = [o for o in obs if o["bias"] == bias]
        if not cands:
            out[key] = None
            continue
        best = min(cands, key=lambda o: _ob_distance(price, o))
        dist = _ob_distance(price, best)
        out[key] = {
            "kind": best["kind"],
            "top": round(best["top"], 2), "bottom": round(best["bottom"], 2),
            "status": best.get("status", "Fresh"),
            "distance_pts": round(dist, 2),
            "distance_pct": round(dist / price * 100, 3) if price else None,
        }
    return out


def build_board(tfs, price, smc_full, st_dirs, ema_pos):
    """10 timeframe ki board rows + counts + top bullish/bearish setup.
    smc_full: tf -> smc_analyze ka pura result (obs samet).
    st_dirs: tf -> available Supertrend settings ki direction list.
    ema_pos: tf -> EMA 9/21/50/200 ke uper(+1)/niche(-1) ki list."""
    rows = []
    for label, _iv, _factor, _mins in TIMEFRAMES:
        bars = tfs.get(label, {}).get("closed", [])
        smc = smc_full.get(label)
        if not bars or smc is None or not price:
            rows.append({
                "tf": label, "display_tf": DISPLAY_TF.get(label, label),
                "net": None, "strength": None, "direction": "Data kam",
                "reason": "is timeframe ka data abhi nahi mila",
                "price": round(price, 2) if price else None,
                "last_candle_ist": None, "notes": ["data kam hai"],
                "components": None, "nearest_ob": None,
            })
            continue
        notes = []
        internal_bias = smc["internal_bias"]
        swing_bias = smc["swing_bias"]
        internal_pts = 30 * internal_bias
        swing_pts = 15 * swing_bias
        if len(bars) < 60:
            notes.append("swing (50) ke liye data kam hai")
        dirs = st_dirs.get(label, [])
        st_buy = sum(1 for d in dirs if d > 0)
        st_sell = sum(1 for d in dirs if d < 0)
        st_avail = len(dirs)
        st_pts = (st_buy - st_sell) / st_avail * 25 if st_avail else 0
        if st_avail < 4:
            notes.append("Supertrend %d/4 setting hi (data kam)" % st_avail)
        emas = ema_pos.get(label, [])
        ema_up = sum(1 for e in emas if e > 0)
        ema_down = sum(1 for e in emas if e < 0)
        ema_pts = (ema_up - ema_down) / 4 * 15 if emas else 0
        if len(bars) < 200:
            notes.append("lambe EMA approx hain (data kam)")
        near = nearest_obs(price, smc["obs"])
        bull, bear = near["bullish"], near["bearish"]
        if bull and bear:
            ob_pts = 15 if bull["distance_pts"] <= bear["distance_pts"] else -15
        elif bull:
            ob_pts = 15
        elif bear:
            ob_pts = -15
        else:
            ob_pts = 0
            notes.append("koi active order block nahi")
        net = round(internal_pts + swing_pts + st_pts + ema_pts + ob_pts, 1)
        direction = ("Bullish" if net > 10 else
                     "Bearish" if net < -10 else "Neutral")
        if bull and bear:
            closest = bull if bull["distance_pts"] <= bear["distance_pts"] else bear
            closest_word = "Bullish" if closest is bull else "Bearish"
            ob_text = "nearest %s OB %.2f%% door" % (
                closest_word, closest["distance_pct"])
        elif bull:
            ob_text = "keval Bullish OB hai, %.2f%% door" % bull["distance_pct"]
        elif bear:
            ob_text = "keval Bearish OB hai, %.2f%% door" % bear["distance_pct"]
        else:
            ob_text = "koi active OB nahi"
        reason = ("Internal %s, Swing %s, ST %d/%d BUY, EMA %d/4 uper, %s"
                  % (_bias_word(internal_bias), _bias_word(swing_bias),
                     st_buy, st_avail, ema_up, ob_text))
        rows.append({
            "tf": label, "display_tf": DISPLAY_TF.get(label, label),
            "net": net, "strength": int(round(abs(net))),
            "direction": direction, "reason": reason,
            "price": round(price, 2),
            "last_candle_ist": close_time(bars[-1], label)
                .astimezone(IST).strftime("%d %b %H:%M IST"),
            "notes": notes,
            "components": {
                "internal_bias": internal_bias, "internal_pts": internal_pts,
                "swing_bias": swing_bias, "swing_pts": swing_pts,
                "st_buy": st_buy, "st_sell": st_sell,
                "st_available": st_avail, "st_pts": round(st_pts, 1),
                "ema_up": ema_up, "ema_down": ema_down,
                "ema_pts": round(ema_pts, 1), "ob_pts": ob_pts,
            },
            "nearest_ob": near,
        })
    scored = [r for r in rows if r["net"] is not None]
    counts = {
        "Bullish": sum(1 for r in scored if r["direction"] == "Bullish"),
        "Neutral": sum(1 for r in scored if r["direction"] == "Neutral"),
        "Bearish": sum(1 for r in scored if r["direction"] == "Bearish"),
    }
    bullish = sorted((r for r in scored if r["direction"] == "Bullish"),
                     key=lambda r: -r["net"])
    bearish = sorted((r for r in scored if r["direction"] == "Bearish"),
                     key=lambda r: r["net"])
    neutral = sorted((r for r in scored if r["direction"] == "Neutral"),
                     key=lambda r: -abs(r["net"]))
    return {
        "rows": rows, "counts": counts,
        "bullish": bullish, "neutral": neutral, "bearish": bearish,
        "top_bullish": bullish[0] if bullish else None,
        "top_bearish": bearish[0] if bearish else None,
        "formula": ("Internal bias ±30 + Swing bias ±15 + Supertrend "
                    "consensus ±25 + EMA ±15 + nearest OB ±15 = -100..+100"),
    }
