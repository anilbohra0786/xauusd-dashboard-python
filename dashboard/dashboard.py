# -*- coding: utf-8 -*-
# dashboard/dashboard.py - Sab folders ko jodkar /api/dashboard ka pura response banana.

from datetime import datetime

import supertrend
from core.config import IST, TIMEFRAMES
from core.data_feed import load_all
from indicators.ema import ema_series
from indicators.technical import technical_rows
from indicators.vwap import vwap_calendar_series, vwap_series
from levels.fibonacci import build_fibonacci
from levels.important_levels import build_levels
from macro.dxy import get_dxy
from macro.us10y import get_us10y
from market_view.market_view import build_market_view
from news.calendar import get_news_warning
from order_block.board import build_board
from order_block.chart_data import chart_extras
from order_block.xray import build_xray
from sessions.sessions import session_status
from smc.structure import smc_analyze
from strategies.common import sl_hit_time
from strategies.positions import build_alerts, open_positions_json, orderbook_json
from strategies.session_strategy import session_trades
from strategies.vwap_strategy import vwap_trades
from volume_profile.demand_supply import build_demand_supply


CHART_CANDLES = 500     # chart par kam se kam itni candle ka data


def build_dashboard():
    tfs, price, errors, sub_bars, chart_tfs = load_all()
    now_ist = datetime.now(IST)
    today = now_ist.date()
    indicators = {}
    st_dirs = {}   # tf -> list of directions
    ema_pos = {}
    vwap_pos = {}
    tech_counts = {}
    chart = {}
    for label, iv, factor, mins in TIMEFRAMES:
        if label not in tfs:
            continue
        bars = tfs[label]["closed"]
        if len(bars) < 12:   # 1M par ~19 band monthly candles hi hain
            continue
        closes = [b["close"] for b in bars]
        rows = []
        st_dirs[label] = []
        for setting in supertrend.INDICATOR_ORDER:
            last = setting.last(bars)
            if last:
                st_dirs[label].append(last[0])
                rows.append({"name": setting.NAME, "value": round(last[1], 2),
                             "action": "Bullish" if last[0] > 0 else "Bearish"})
            else:
                # Jaise 1M par ST (20,x): 20 band monthly candles abhi
                # pure nahi hue - galat signal ki jagah saaf note.
                rows.append({"name": setting.NAME, "value": None,
                             "action": "Data kam",
                             "note": "band candles kam hain"})
        ema_pos[label] = []
        for p in (9, 21, 50, 200):
            v = ema_series(closes, p)[-1]
            ema_pos[label].append(1 if price > v else -1)
            row = {"name": f"Ema_{p}", "value": round(v, 2),
                   "action": "Bullish" if price > v else "Bearish"}
            if p > len(bars):
                # Jaise Ema_200 1w/1M par: history period se kam hai,
                # value approximate hai - note ke saath dikhao.
                row["note"] = "approx (data kam)"
            rows.append(row)
        if label in ("1w", "1M") and "1d" in tfs:
            vw_last = vwap_calendar_series(tfs["1d"]["closed"], label)[-1]
        else:
            vw_last = vwap_series(bars)[-1]
        vwap_pos[label] = 1 if price > vw_last else -1
        rows.append({"name": "VWAP", "value": round(vw_last, 2),
                     "action": "Bullish" if price > vw_last else "Bearish"})
        for name, val, action in technical_rows(bars):
            rows.append({"name": name,
                         "value": round(val, 2) if val is not None else None,
                         "action": action,
                         **({"note": "band candles kam hain"}
                            if action == "Data kam" else {})})
        counts = {"Bullish": 0, "Neutral": 0, "Bearish": 0}
        for r in rows:
            if r["action"] in counts:
                counts[r["action"]] += 1
        tech_counts[label] = counts
        indicators[label] = {"rows": rows, "counts": counts,
                             "bars": len(bars)}
    # Chart: jama history wale bars se aakhri 500 candle tak. Overlay
    # lines (ST/EMA/VWAP) poori history par banti hain, phir aakhri
    # 500 ka hissa bheja jata hai - isse EMA 200 jaise lambe indicator
    # zyada candle par sahi bante hain. Jahan 500 candle hi nahi hain
    # (data source par purani history utni hi hai), wahan jitni hain
    # utni bhejo aur saaf note do - jhootha 500 kabhi mat dikhao.
    for label, iv, factor, mins in TIMEFRAMES:
        if label not in chart_tfs:
            continue
        all_bars = chart_tfs[label]["all"]
        cb = all_bars[-CHART_CANDLES:]
        off = len(all_bars) - len(cb)
        st_line = supertrend.st_20_2.line(all_bars)
        if label in ("1w", "1M") and "1d" in chart_tfs:
            vw_all = vwap_calendar_series(chart_tfs["1d"]["all"], label)
        else:
            vw_all = vwap_series(all_bars)
        closes_all = [b["close"] for b in all_bars]
        emas = {p: ema_series(closes_all, p) for p in (9, 21, 50, 200)}
        st_all = {}
        for setting in supertrend.ALL:
            line = setting.line(all_bars)
            st_all[setting.NAME] = [round(line[off + i][1], 2) if line[off + i] else None for i in range(len(cb))]
        note = None
        if len(cb) < CHART_CANDLES:
            note = ("is timeframe par %d candle hi milti hain - data "
                    "source par purani history itni hi hai; dashboard "
                    "chalte rehne par history judti jayegi" % len(cb))
        chart[label] = {
            "st_all": st_all,
            "available": len(cb),
            "note": note,
            "candles": [{"epoch": int(b["dt"].timestamp()),
                         "t": b["dt"].astimezone(IST).strftime("%d %b %H:%M"),
                         "o": b["open"], "h": b["high"], "l": b["low"], "c": b["close"],
                         "v": round(b.get("tickVolume") or 0)} for b in cb],
            "st": [round(st_line[off + i][1], 2) if st_line[off + i] else None for i in range(len(cb))],
            "st_dir": [st_line[off + i][0] if st_line[off + i] else None for i in range(len(cb))],
            "vwap": [round(vw_all[off + i], 2) for i in range(len(cb))],
            "ema9": [round(emas[9][off + i], 2) for i in range(len(cb))],
            "ema21": [round(emas[21][off + i], 2) for i in range(len(cb))],
            "ema50": [round(emas[50][off + i], 2) for i in range(len(cb))],
            "ema200": [round(emas[200][off + i], 2) for i in range(len(cb))],
        }
    # strategies
    all_trades, all_opens = [], []
    for label, iv, factor, mins in TIMEFRAMES:
        if label not in tfs:
            continue
        bars = tfs[label]["closed"]
        for setting in supertrend.ALL:
            t, o = setting.trades(label, bars)
            all_trades += t; all_opens += o
    for label in ("3m", "5m", "15m"):
        if label in tfs:
            t, o = session_trades(label, tfs[label]["closed"], sub_bars)
            all_trades += t; all_opens += o
    for label in ("3m", "5m", "15m", "30m", "45m"):
        if label in tfs:
            t, o = vwap_trades(label, tfs[label]["closed"], sub_bars)
            all_trades += t; all_opens += o
    # Session/VWAP exit LIVE hai: forming candle mein SL hit ho to abhi exit
    still_open = []
    for o in all_opens:
        if ("Session" in o["strategy"] or o["strategy"] == "VWAP") and o["sl"] and o["tf"] in tfs:
            forming = tfs[o["tf"]]["all"][-1] if tfs[o["tf"]]["all"] else None
            if forming and forming["isOpen"] and ((o["direction"] > 0 and forming["low"] <= o["sl"]) or
                                                  (o["direction"] < 0 and forming["high"] >= o["sl"])):
                all_trades.append({"strategy": o["strategy"], "tf": o["tf"], "direction": o["direction"],
                                   "entry": o["entry"], "entry_time": o["entry_time"], "exit": o["sl"],
                                   "exit_time": sl_hit_time(sub_bars, forming, o["tf"], o["direction"], o["sl"]),
                                   "reason": "Trailing SL (live)"})
                continue
        still_open.append(o)
    all_opens = still_open
    open_json = open_positions_json(all_opens, price)
    orderbook = orderbook_json(all_trades, all_opens, today)
    alerts = build_alerts(all_trades, all_opens, today)
    # SMC per timeframe
    smc = {}
    smc_full = {}   # pura SMC result (obs samet) - LIVE BOARD ke liye
    all_obs, all_fvgs = [], []
    for label, iv, factor, mins in TIMEFRAMES:
        if label not in tfs or len(tfs[label]["closed"]) < 12:
            continue
        s = smc_analyze(label, tfs[label]["closed"])
        smc_full[label] = s
        smc[label] = {k: s[k] for k in ("tf", "internal", "swing", "internal_bias",
                                        "swing_bias", "recent", "range_high", "range_low", "equilibrium")}
        smc[label]["eq_levels"] = [{"name": n, "value": round(v, 2)} for n, v in s["eq_levels"]]
        smc[label]["premium_discount"] = "Premium" if price > s["equilibrium"] else "Discount"
        if len(tfs[label]["closed"]) < 60:
            # Swing structure (50) ke liye candles kam hain (1w/1M)
            smc[label]["note"] = ("swing (50) ke liye data kam hai, "
                                  "internal structure hi dikh raha hai")
        if label in chart:
            chart[label]["obs"] = [{"top": round(o["top"], 2), "bottom": round(o["bottom"], 2),
                                    "bias": o["bias"], "kind": o["kind"],
                                    "status": o.get("status", "Fresh"),
                                    "epoch": int(o["time"].timestamp())} for o in s["obs"][:12]]
            # Order Block Chart page ke extras: structure trend,
            # aakhri BOS/CHoCH, premium/discount, zinda zones,
            # EQH/EQL liquidity, important levels
            # (order_block/chart_data.py). Band candles hisaab ke
            # liye, chart candles count/span ke liye jati hain.
            chart_bars = (chart_tfs[label]["all"][-CHART_CANDLES:]
                          if label in chart_tfs else [])
            chart[label].update(chart_extras(
                label, price, s,
                bars=tfs[label]["closed"], chart_bars=chart_bars))
            chart[label]["fvgs"] = [{"top": round(f["top"], 2), "bottom": round(f["bottom"], 2),
                                     "bias": f["bias"], "epoch": int(f["time"].timestamp())}
                                    for f in s["fvgs"][-8:]]
        for ob_ in s["obs"][:8]:
            all_obs.append({"tf": label, "kind": ob_["kind"], "bias": ob_["bias"],
                            "status": ob_.get("status", "Fresh"),
                            "time": ob_["time"].astimezone(IST).strftime("%d %b %H:%M IST"),
                            "top": round(ob_["top"], 2), "bottom": round(ob_["bottom"], 2),
                            "distance": round(((ob_["top"] + ob_["bottom"]) / 2) - price, 2)})
        for f in s["fvgs"][-6:]:
            all_fvgs.append({"tf": label, "bias": f["bias"], "top": round(f["top"], 2),
                             "bottom": round(f["bottom"], 2),
                             "distance": round(((f["top"] + f["bottom"]) / 2) - price, 2)})
    all_obs.sort(key=lambda x: abs(x["distance"]))
    all_fvgs.sort(key=lambda x: abs(x["distance"]))
    # Fibonacci retracement (levels/fibonacci.py) - recent bade swing se
    fib = build_fibonacci(tfs, price)
    # levels + pivots (levels/important_levels.py), Fib levels bhi important
    # levels mein shamil hain taaki resistance/support aur Market View
    # ke SL/targets mein bhi aayen
    piv, resistance, support, chart_levels = build_levels(tfs, price, all_obs, all_fvgs, smc, fib)
    for tf_ in chart:
        chart[tf_]["levels"] = chart_levels
    # demand / supply (volume_profile/demand_supply.py)
    demand_supply = build_demand_supply(tfs, today)
    # DXY + US 10Y (macro/), news warning (news/calendar.py) - cache se, fail ho to None
    dxy = get_dxy()
    us10y = get_us10y()
    news_warning = get_news_warning()
    # market view (market_view/market_view.py)
    market_view = build_market_view(price, st_dirs, ema_pos, vwap_pos, smc, tech_counts,
                                    indicators, resistance, support, dxy, us10y, news_warning,
                                    fib)
    sessions_data = session_status(tfs, all_trades, all_opens)
    # LIVE BOARD: Live Order Block Board score + Market X-Ray
    # (order_block/board.py + order_block/xray.py, SMC hisaab smc/ se)
    board = build_board(tfs, price, smc_full, st_dirs, ema_pos)
    xray = build_xray(board, tfs, sessions_data)
    # din ka summary (stat cards ke liye): aaj ka open/high/low + kal ka close
    day_summary = None
    if "1d" in tfs and tfs["1d"]["all"]:
        d_bars = tfs["1d"]["all"]
        cur = d_bars[-1]
        prev_close = d_bars[-2]["close"] if len(d_bars) > 1 else cur["open"]
        day_summary = {"open": round(cur["open"], 2), "high": round(cur["high"], 2),
                       "low": round(cur["low"], 2), "prev_close": round(prev_close, 2),
                       "change": round(price - prev_close, 2) if price else None,
                       "change_pct": round((price - prev_close) / prev_close * 100, 2) if price and prev_close else None}
    return {
        "day_summary": day_summary,
        "price": round(price, 2) if price else None,
        "updated_ist": now_ist.strftime("%d %b %Y %H:%M:%S IST"),
        "errors": errors,
        "indicators": indicators, "chart": chart,
        "smc": smc, "obs": all_obs[:24], "fvgs": all_fvgs[:16],
        "levels": {"resistance": resistance, "support": support},
        "pivots": piv, "fibonacci": fib, "demand_supply": demand_supply,
        "sessions": sessions_data,
        "order_block_board": board, "market_xray": xray,
        "market_view": market_view,
        "open_positions": open_json, "orderbook": orderbook,
        "alerts": alerts[:300], "alerts_date": today.strftime("%d %b %Y"),
    }
