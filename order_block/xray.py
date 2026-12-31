# -*- coding: utf-8 -*-
# order_block/xray.py - Market X-Ray ka hisaab.
# Har timeframe ek dot: x-axis board ka net score (-100 bearish ..
# +100 bullish), y-axis momentum = pichhli 20 band candles mein
# price change % (data kam ho to jitni band candles hain utni,
# note ke saath). Saath mein session x-ray: Tokyo/London/New York/
# Sydney ka high/low, range points, first-candle breakout status
# (long/short/nahi) aur abhi live session kaun sa hai.

from core.config import SESSIONS
from order_block.board import DISPLAY_TF
from sessions.sessions import in_session

MOMENTUM_BARS = 20


def _momentum(bars):
    """Pichhli 20 band candles ka price change % (+ kitni candle lagi)."""
    seg = bars[-MOMENTUM_BARS:] if len(bars) > MOMENTUM_BARS else bars
    if len(seg) < 2 or not seg[0]["close"]:
        return None, len(seg)
    change = (seg[-1]["close"] - seg[0]["close"]) / seg[0]["close"] * 100
    return round(change, 3), len(seg)


def build_xray(board, tfs, sessions):
    """Board rows se dots + leading/lagging + session x-ray.
    sessions: sessions/sessions.py ke session_status ka result."""
    dots = []
    for row in board["rows"]:
        bars = tfs.get(row["tf"], {}).get("closed", [])
        momentum, used = _momentum(bars)
        dots.append({
            "tf": row["tf"], "display_tf": DISPLAY_TF.get(row["tf"], row["tf"]),
            "net": row["net"], "momentum_pct": momentum,
            "momentum_bars": used,
            "momentum_note": (None if used >= MOMENTUM_BARS else
                              "keval %d band candle (data kam)" % used),
            "direction": row["direction"], "strength": row["strength"],
        })
    scored = [d for d in dots if d["net"] is not None]
    leading = max(scored, key=lambda d: d["net"]) if scored else None
    lagging = min(scored, key=lambda d: d["net"]) if scored else None
    # Session high/low ke liye latest instance (5m candles se):
    # live session ka chalu instance, baaki ka pichhla instance -
    # taaki Sydney/New York ke high/low khaali na dikhein. Instance
    # ka pehla bar session start par na ho to data kam ka note.
    bars5 = tfs.get("5m", {}).get("all", [])
    def latest_instance(start, end):
        inst = []
        for b in reversed(bars5):
            if in_session(b["dt"].hour, start, end):
                inst.append(b)
            elif inst:
                break
        return list(reversed(inst))
    hours = {name: (start, end) for name, start, end in SESSIONS}
    session_rows = []
    for s in sessions or []:
        high, low = s.get("high"), s.get("low")
        first_high, first_low = s.get("first_high"), s.get("first_low")
        instance_label = "live session" if s.get("live") else "pichhla session"
        instance_note = None
        start, end = hours.get(s["name"], (None, None))
        if start is not None:
            inst = latest_instance(start, end)
            if inst:
                if high is None:
                    high = round(max(b["high"] for b in inst), 2)
                    low = round(min(b["low"] for b in inst), 2)
                if first_high is None:
                    first_high = round(inst[0]["high"], 2)
                    first_low = round(inst[0]["low"], 2)
                if inst[0]["dt"].hour != start:
                    instance_note = "session ki shuru ki candles data mein nahi, range adhura ho sakta hai"
            elif high is None:
                instance_note = "is session ka data abhi nahi mila"
        rng = round(high - low, 2) if high is not None and low is not None else None
        if s.get("long_taken") and s.get("short_taken"):
            breakout = "LONG + SHORT dono liye"
        elif s.get("long_taken"):
            breakout = "LONG liya"
        elif s.get("short_taken"):
            breakout = "SHORT liya"
        else:
            breakout = "abhi nahi"
        session_rows.append({
            "name": s["name"], "live": bool(s.get("live")),
            "ist_time": s.get("ist_time"),
            "high": high, "low": low, "range_pts": rng,
            "first_high": first_high, "first_low": first_low,
            "instance_label": instance_label, "instance_note": instance_note,
            "breakout": breakout,
            "next_start_ist": s.get("next_start_ist"),
        })
    live_names = [s["name"] for s in session_rows if s["live"]]
    ranked = sorted((s for s in session_rows if s["range_pts"] is not None),
                    key=lambda s: -s["range_pts"])
    if ranked:
        flow = ("Session range ranking: " + " > ".join(
            "%s %.2f pts" % (s["name"], s["range_pts"]) for s in ranked)
            + " · abhi live: " + (", ".join(live_names) if live_names
                                   else "koi session live nahi"))
    else:
        flow = "Session range ka data abhi nahi mila"
    return {
        "dots": dots, "counts": board["counts"],
        "leading": leading, "lagging": lagging,
        "sessions": session_rows, "live_sessions": live_names,
        "flow": flow,
    }
