# -*- coding: utf-8 -*-
# market_view/market_view.py - Market View tab: Supertrend/EMA/VWAP/SMC/Technical milakar
# BUY/SELL/NEUTRAL bias, entry zone, SL, Target 1/2 aur invalidation.


def build_market_view(price, st_dirs, ema_pos, vwap_pos, smc, tech_counts,
                      indicators, resistance, support, dxy, us10y, news_warning,
                      fib=None):
    """Combined bias score + reasons, entry zone, SL, targets, invalidation."""
    # market view score
    score = 0.0; reasons = []
    st_all = [d for v in st_dirs.values() for d in v]
    if st_all:
        s = sum(st_all) / len(st_all)
        score += 3 * s
        reasons.append(f"Supertrend: {sum(1 for d in st_all if d > 0)}/{len(st_all)} BUY")
    ema_all = [d for v in ema_pos.values() for d in v]
    if ema_all:
        score += 2 * sum(ema_all) / len(ema_all)
        reasons.append(f"EMA: price {sum(1 for d in ema_all if d > 0)}/{len(ema_all)} EMA ke uper")
    vw5 = [vwap_pos[t] for t in ("3m", "5m", "15m", "30m", "45m") if t in vwap_pos]
    if vw5:
        score += 1.5 * sum(vw5) / len(vw5)
        reasons.append(f"VWAP: {sum(1 for d in vw5 if d > 0)}/{len(vw5)} timeframe (3m-45m) uper")
    smc_bias = [smc[t]["internal_bias"] for t in ("15m", "1h", "4h") if t in smc]
    if smc_bias:
        score += 2 * sum(smc_bias) / len(smc_bias)
        reasons.append("SMC internal bias (15m/1h/4h): " +
                       ", ".join("Bullish" if b > 0 else "Bearish" if b < 0 else "Neutral" for b in smc_bias))
    tc = tech_counts.get("15m")
    if tc:
        score += 1.5 * (tc["Bullish"] - tc["Bearish"]) / max(1, sum(tc.values()))
        reasons.append(f"Technical (15m): Bullish {tc['Bullish']} / Neutral {tc['Neutral']} / Bearish {tc['Bearish']}")
    if fib and fib.get("nearest"):
        n = fib["nearest"]
        reasons.append(f"Fibonacci: sabse paas {n['label']} @ {n['value']} "
                       f"({n['distance']:+.2f} pts), swing {fib['swing_low']} - {fib['swing_high']}")
    bias = "BUY" if score > 1 else "SELL" if score < -1 else "NEUTRAL"
    # Dikhawa ke liye label/lean (score ka hisaab wahi, max +/-10):
    # |score| > 5 = Strong, beech wala hissa NEUTRAL lekin lean score ki disha mein.
    if score > 5:
        bias_label = "Strong BUY"
    elif score > 1:
        bias_label = "BUY"
    elif score < -5:
        bias_label = "Strong SELL"
    elif score < -1:
        bias_label = "SELL"
    else:
        bias_label = "NEUTRAL"
    lean = "BUY" if score > 0 else "SELL" if score < 0 else None
    atr15 = next((r["value"] for r in indicators.get("15m", {}).get("rows", [])
                  if r["name"] == "ATR (14)"), 5)
    if bias == "SELL":
        entry_zone = [round(price, 2), round(price + atr15 * 0.5, 2)]
        res = next((x["value"] for x in resistance if x["value"] > price + atr15 * 0.8), None)
        sl = round((res + 2) if res else price + atr15 * 1.5, 2)
        targets = [x["value"] for x in support if x["value"] < price - 3][:2]
        invalidation = f"Price {sl} ke uper close kare to SELL view galat"
    elif bias == "BUY":
        entry_zone = [round(price - atr15 * 0.5, 2), round(price, 2)]
        sup = next((x["value"] for x in support if x["value"] < price - atr15 * 0.8), None)
        sl = round((sup - 2) if sup else price - atr15 * 1.5, 2)
        targets = [x["value"] for x in resistance if x["value"] > price + 3][:2]
        invalidation = f"Price {sl} ke niche close kare to BUY view galat"
    else:
        entry_zone = [round(price - atr15 * 0.5, 2), round(price + atr15 * 0.5, 2)]
        sl = None; targets = []
        invalidation = "Bias clear nahi hai - level break + candle close ka wait karo"
    market_view = {"bias": bias, "bias_label": bias_label, "lean": lean,
                   "score": round(score, 2), "score_max": 10,
                   "atr15": round(atr15, 2) if atr15 else None, "reasons": reasons,
                   "entry_zone": entry_zone, "sl": sl, "targets": targets,
                   "risk_points": round(abs(price - sl), 2) if sl else None,
                   "invalidation": invalidation, "dxy": dxy, "us10y": us10y, "news_warning": news_warning,
                   "fibonacci": ({"nearest": fib["nearest"], "above": fib["above"],
                                  "below": fib["below"], "swing_high": fib["swing_high"],
                                  "swing_low": fib["swing_low"]} if fib else None),
                   "rr1": round(abs(targets[0]-price)/abs(price-sl),2) if (sl and targets) else None,
                   "rr2": round(abs(targets[1]-price)/abs(price-sl),2) if (sl and len(targets)>1) else None}
    return market_view
