# -*- coding: utf-8 -*-
# backtest/backtest.py - Backtest page ka data jodna.
#
# Strategy ke trades wahi hain jo dashboard har refresh par purani
# band candles par chalakar banata hai (Supertrend chaaro setting,
# Session, VWAP - bilkul live wale niyam). Yahan unhi closed trades
# ko strategy + timeframe ke hisaab se baantkar page ko bhejte hain;
# page par strategy/timeframe/samay chunne se win rate, PnL,
# drawdown aur equity curve wahi se banta hai.
#
# Imaandaar seema: dashboard ke paas purana data seemit hai
# (3m ~100 candle, 15m ~193, 1d ~500), isliye ye backtest chhota
# hai. Spread/slippage isme nahi gina gaya. 5 saal wala bada
# backtest alag report mein hai (OANDA M1 data par; Dukascopy
# download dheema chal raha hai, uski report abhi nahi aayi).
import supertrend
from core.config import IST, TIMEFRAMES
from core.timeutil import close_time
from strategies.common import dir_word, pnl_points
from strategies.session_strategy import session_trades
from strategies.vwap_strategy import vwap_trades


def _trade_json(t):
    return {"strategy": t["strategy"], "tf": t["tf"],
            "position": dir_word(t["strategy"], t["direction"]),
            "entry": round(t["entry"], 2),
            "entry_time": t["entry_time"].astimezone(IST).strftime("%d %b %Y %H:%M IST"),
            "exit": round(t["exit"], 2),
            "exit_time": t["exit_time"].astimezone(IST).strftime("%d %b %Y %H:%M IST"),
            "exit_epoch": int(t["exit_time"].timestamp()),
            "reason": t["reason"],
            "pnl": round(pnl_points(t["direction"], t["entry"], t["exit"]), 2)}


def _group_of(strategy):
    if strategy.startswith("ST "):
        return strategy            # chaaro setting alag-alag
    if "Session" in strategy:
        return "Session"           # chaaro session ek saath
    return "VWAP"


def _trades_from_history(chart_tfs, bars1m):
    """Jama history wali band candles par wahi live niyam chalao.

    Dashboard chalte rehne par history judti jati hai (chart wali
    jama history), isliye backtest ka data samay ke saath badhta
    hai - hosted dashboard par bhi yahi hota hai. Indicators,
    positions aur alerts taaza data par hi rehte hain, unpar iska
    asar nahi.
    """
    trades = []
    for label, iv, factor, mins in TIMEFRAMES:
        if label not in chart_tfs:
            continue
        bars = chart_tfs[label]["closed"]
        for setting in supertrend.ALL:
            t, _o = setting.trades(label, bars)
            trades += t
    for label in ("3m", "5m", "15m"):
        if label in chart_tfs:
            t, _o = session_trades(label, chart_tfs[label]["closed"], bars1m)
            trades += t
    for label in ("3m", "5m", "15m", "30m", "45m"):
        if label in chart_tfs:
            t, _o = vwap_trades(label, chart_tfs[label]["closed"], bars1m)
            trades += t
    return trades


def build_backtest(chart_tfs, tfs, bars1m=None):
    """Closed trades ko 'strategy|timeframe' combos mein baanto.

    'ALL|<tf>' mein us timeframe ki saari strategy ek saath aati hain
    (Supertrend chaaro + Session agar 3m/5m/15m + VWAP agar 3m-45m).
    Saath mein har timeframe ka data-meta: kitni band candle, kab se
    kab tak - taaki page par seema saaf dikhe.
    """
    combos = {}
    for t in _trades_from_history(chart_tfs, bars1m):
        grp = _group_of(t["strategy"])
        for key in ("%s|%s" % (grp, t["tf"]), "ALL|%s" % t["tf"]):
            combos.setdefault(key, []).append(t)
    out = {}
    for key, trades in combos.items():
        trades = sorted(trades, key=lambda x: x["exit_time"])
        out[key] = [_trade_json(t) for t in trades]
    meta = {}
    for label, iv, factor, mins in TIMEFRAMES:
        src = chart_tfs if label in chart_tfs else tfs
        if label not in src or not src[label]["closed"]:
            continue
        closed = src[label]["closed"]
        meta[label] = {
            "candles": len(closed),
            "from_ist": closed[0]["dt"].astimezone(IST).strftime("%d %b %Y %H:%M IST"),
            "to_ist": close_time(closed[-1], label).astimezone(IST).strftime("%d %b %Y %H:%M IST"),
            # Page par date chunav asal data se bahar ho to saaf note
            # dene ke liye epoch bhi bhejo (IST string se hisaab mushkil).
            "from_epoch": int(closed[0]["dt"].timestamp()),
            "to_epoch": int(close_time(closed[-1], label).timestamp()),
        }
    # Testing lab ke liye band candles (jama history, aakhri 500):
    # page par apni strategy/indicator setting bana kar test hoti hai,
    # hisaab page par hi banta hai. [epoch, open, high, low, close, volume]
    candles = {}
    for label, iv, factor, mins in TIMEFRAMES:
        src = chart_tfs if label in chart_tfs else tfs
        if label not in src:
            continue
        candles[label] = [[int(b["dt"].timestamp()), round(b["open"], 2),
                           round(b["high"], 2), round(b["low"], 2),
                           round(b["close"], 2),
                           round(b.get("tickVolume") or 0)]
                          for b in src[label]["closed"][-500:]]
    return {"combos": out, "meta": meta, "candles": candles}
