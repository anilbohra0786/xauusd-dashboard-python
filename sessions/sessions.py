# -*- coding: utf-8 -*-
# sessions/sessions.py - Sessions tab ka data: live status, high/low, first-candle breakout, countdown.
from datetime import datetime, timedelta

from core.config import IST, SESSIONS, UTC
from core.timeutil import ist_date


def in_session(hour, start, end):
    return (start <= hour < end) if start < end else (hour >= start or hour < end)

def session_status(tfs, trades, opens):
    now = datetime.now(UTC)
    out = []
    for name, start, end in SESSIONS:
        live = in_session(now.hour, start, end)
        def instance(tf):
            bars = tfs.get(tf, {}).get("all", [])
            inst = []
            for b in reversed(bars):
                if in_session(b["dt"].hour, start, end):
                    inst.append(b)
                elif inst:
                    break
            return list(reversed(inst))
        inst5 = instance("5m")
        nxt = now.replace(minute=0, second=0, microsecond=0)
        for _ in range(25):
            nxt += timedelta(hours=1)
            if nxt.hour == start:
                break
        today = now.astimezone(IST).date()
        ran_today = live or now.hour >= start or (end < start and now.hour < end)
        breakout = []
        for tf in ("3m", "5m", "15m"):
            inst = instance(tf)
            first = inst[0] if inst else None
            taken = {"LONG": False, "SHORT": False}
            for t in trades + opens:
                if t["strategy"] == f"{name} Session" and t["tf"] == tf and ist_date(t["entry_time"]) == today:
                    taken["LONG" if t["direction"] > 0 else "SHORT"] = True
            breakout.append({"tf": tf,
                             "first_high": round(first["high"], 2) if (first and ran_today) else None,
                             "first_low": round(first["low"], 2) if (first and ran_today) else None,
                             "long_taken": taken["LONG"], "short_taken": taken["SHORT"]})
        taken_any = {"LONG": any(b["long_taken"] for b in breakout),
                     "SHORT": any(b["short_taken"] for b in breakout)}
        ist_start = (now.replace(hour=start, minute=0, second=0, microsecond=0)
                     .astimezone(IST).strftime("%H:%M"))
        ist_end = (now.replace(hour=end, minute=0, second=0, microsecond=0)
                   .astimezone(IST).strftime("%H:%M"))
        out.append({
            "name": name, "live": live,
            "ist_time": f"{ist_start} - {ist_end} IST",
            "high": round(max(b["high"] for b in inst5), 2) if (inst5 and ran_today) else None,
            "low": round(min(b["low"] for b in inst5), 2) if (inst5 and ran_today) else None,
            "first_high": breakout[1]["first_high"], "first_low": breakout[1]["first_low"],
            "breakout": breakout,
            "long_taken": taken_any["LONG"], "short_taken": taken_any["SHORT"],
            "next_start_ist": nxt.astimezone(IST).strftime("%d %b %H:%M IST"),
            "starts_in_min": int((nxt - now).total_seconds() // 60) if not live else 0,
        })
    return out
