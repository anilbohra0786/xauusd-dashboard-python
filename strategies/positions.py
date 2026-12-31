# -*- coding: utf-8 -*-
# strategies/positions.py - Open positions, orderbook (keval aaj) aur ENTRY/EXIT alerts jodna.
from core.config import IST, TF_MIN
from core.timeutil import ist_date, ist_str
from strategies.common import dir_word, pnl_points


def build_alerts(trades, opens, today_ist):
    """Aaj (IST) ke ENTRY/EXIT alerts, Anil ke exact format mein."""
    events = []
    for t in trades:
        if ist_date(t["entry_time"]) == today_ist:
            events.append((t["entry_time"],
                f"XAUUSD | {t['tf']} | {t['strategy']} | {dir_word(t['strategy'], t['direction'])} ENTRY @ {t['entry']:.2f} | {ist_str(t['entry_time'])}"))
        if ist_date(t["exit_time"]) == today_ist:
            p = pnl_points(t["direction"], t["entry"], t["exit"])
            events.append((t["exit_time"],
                f"XAUUSD | {t['tf']} | {t['strategy']} | {dir_word(t['strategy'], t['direction'])} EXIT @ {t['exit']:.2f} | PnL {p:+.2f} | {ist_str(t['exit_time'])}"))
    for o in opens:
        if ist_date(o["entry_time"]) == today_ist:
            events.append((o["entry_time"],
                f"XAUUSD | {o['tf']} | {o['strategy']} | {dir_word(o['strategy'], o['direction'])} ENTRY @ {o['entry']:.2f} | {ist_str(o['entry_time'])}"))
    events.sort(key=lambda x: x[0], reverse=True)
    return [line for _, line in events]

def open_positions_json(all_opens, price):
    """Open Positions tab ka data: strategy/timeframe order mein, PnL points ke saath."""
    open_json = []
    for o in sorted(all_opens, key=lambda x: (x["strategy"], TF_MIN[x["tf"]])):
        p = pnl_points(o["direction"], o["entry"], price)
        open_json.append({"strategy": o["strategy"], "tf": o["tf"],
                          "position": dir_word(o["strategy"], o["direction"]),
                          "entry": round(o["entry"], 2),
                          "entry_time": o["entry_time"].astimezone(IST).strftime("%d %b %H:%M IST"),
                          "sl": round(o["sl"], 2) if o["sl"] else None,
                          "pnl": round(p, 2)})
    return open_json


def orderbook_json(all_trades, all_opens, today):
    """Orderbook: keval current date (IST), entry aur exit dono aaj ki trades."""
    ob = [t for t in all_trades
          if ist_date(t["entry_time"]) == today and ist_date(t["exit_time"]) == today]
    ob.sort(key=lambda t: t["exit_time"], reverse=True)
    ob_json, wins, losses, total_pnl = [], 0, 0, 0.0
    by_strategy = {}
    for t in ob:
        p = pnl_points(t["direction"], t["entry"], t["exit"])
        total_pnl += p
        wins += 1 if p > 0 else 0
        losses += 1 if p <= 0 else 0
        grp = "Supertrend" if t["strategy"].startswith("ST ") else \
              "Session" if "Session" in t["strategy"] else "VWAP"
        g = by_strategy.setdefault(grp, {"count": 0, "pnl": 0.0})
        g["count"] += 1; g["pnl"] += p
        ob_json.append({"strategy": t["strategy"], "tf": t["tf"],
                        "position": dir_word(t["strategy"], t["direction"]),
                        "entry": round(t["entry"], 2),
                        "entry_time": t["entry_time"].astimezone(IST).strftime("%H:%M IST"),
                        "exit": round(t["exit"], 2),
                        "exit_time": t["exit_time"].astimezone(IST).strftime("%H:%M IST"),
                        "reason": t["reason"], "pnl": round(p, 2)})
    for g in by_strategy.values():
        g["pnl"] = round(g["pnl"], 2)
    pnls = [x["pnl"] for x in ob_json]
    return {"date": today.strftime("%d %b %Y"), "trades": ob_json,
            "total": len(ob_json), "wins": wins, "losses": losses,
            "win_rate": round(100 * wins / len(ob_json)) if ob_json else 0,
            "total_pnl": round(total_pnl, 2),
            "best": max(pnls) if pnls else None, "worst": min(pnls) if pnls else None,
            "by_strategy": by_strategy,
            "open_today": sum(1 for o in all_opens if ist_date(o["entry_time"]) == today)}
