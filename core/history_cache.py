# -*- coding: utf-8 -*-
# core/history_cache.py - Chart ki purani candle history computer par
# jama karna. biquote par har interval ki history ek had tak hi milti
# hai (jaise 15m par ~193 candle) aur purani date maangne par bhi
# usse peeche ka data nahi milta. Isliye dashboard chalte rehne par
# har interval ki band candles yahan judti rehti hain, taaki samay ke
# saath chart par 500 candle tak history ban jaye. Ye sirf chart ke
# liye hai - indicators/positions/alerts ka hisaab pehle jaisa hi
# taaza data par hota hai, isse unme koi badlav nahi aata.
#
# History file dashboard wali directory ke BAAHAR, user ke home folder
# mein rehti hai (~/.xauusd-dashboard/history.json), taaki nayi zip ke
# liye purani directory delete karne par jama history na ude.
# Reset karna ho to wo file delete kar do.
import json
import os
import threading
import time
from datetime import datetime, timezone

# Har interval par kitni raw candle rakhein: 3m ke liye 1m ki 1500
# (500 x 3) aur 45m ke liye 15m ki 1500 (500 x 3) chahiye, baaki
# seedhe 500; uper thoda extra indicator warm-up ke liye hai.
HISTORY_CAPS = {"1m": 1800, "5m": 600, "15m": 1800, "30m": 600,
                "1h": 600, "4h": 600, "1d": 600}
SAVE_GAP = 30           # file mein likhne ke beech kam se kam itne second

_lock = threading.Lock()
_store = None           # interval -> {epoch: [o, h, l, c, v]}
_last_save = 0.0
_dirty = False


def _path():
    env = os.environ.get("XAUUSD_HISTORY_FILE")
    if env:
        return env
    return os.path.join(os.path.expanduser("~"),
                        ".xauusd-dashboard", "history.json")


def _load():
    """File se purani history ek baar padho; file na ho / kharab ho
    to khaali se shuru karo (dashboard rukna nahi chahiye)."""
    global _store
    if _store is not None:
        return _store
    store = {iv: {} for iv in HISTORY_CAPS}
    try:
        with open(_path(), encoding="utf-8") as f:
            data = json.load(f)
        for iv, rows in (data.get("bars") or {}).items():
            if iv not in store:
                continue
            for row in rows:
                epoch, o, h, l, c, v = row
                store[iv][int(epoch)] = [float(o), float(h), float(l),
                                         float(c), float(v)]
    except Exception:
        pass
    for iv in store:
        _prune(store, iv)
    _store = store
    return _store


def _prune(store, iv):
    cap = HISTORY_CAPS[iv]
    epochs = sorted(store[iv])
    for epoch in epochs[:-cap] if len(epochs) > cap else []:
        del store[iv][epoch]


def _save_locked():
    """Band candles file mein likho (chal rahi candle nahi, wo abhi
    adhuri hai). Likhna fail ho to chup raho - history memory mein
    to judti hi rahegi, dashboard nahi rukega."""
    global _last_save, _dirty
    now = time.time()
    if not _dirty or now - _last_save < SAVE_GAP:
        return
    _last_save = now
    _dirty = False
    try:
        path = _path()
        folder = os.path.dirname(path)
        if folder:
            os.makedirs(folder, exist_ok=True)
        data = {"version": 1, "bars": {
            iv: [[epoch] + vals for epoch, vals in sorted(rows.items())]
            for iv, rows in _store.items()}}
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, separators=(",", ":"))
        os.replace(tmp, path)
    except Exception:
        pass


def merge_history(raw):
    """Taaza fetch hue bars ko jama history mein milao aur har
    interval ke badhe hue bars wapas do (chart ke liye).
    raw: interval -> bars list (ya Exception, wo chhod diya jata hai).
    Chal rahi (open) candle sirf memory mein rehti hai, file mein
    band hone ke baad hi jati hai."""
    global _dirty
    with _lock:
        store = _load()
        out = {}
        for iv in HISTORY_CAPS:
            fresh = raw.get(iv)
            fresh = fresh if isinstance(fresh, list) else []
            rows = store[iv]
            for b in fresh:
                epoch = int(b["dt"].timestamp())
                vals = [b["open"], b["high"], b["low"], b["close"],
                        b.get("tickVolume") or 0]
                if not b.get("isOpen") and rows.get(epoch) != vals:
                    rows[epoch] = vals
                    _dirty = True
            _prune(store, iv)
            # Jama band candles + taaza bars (chal rahi candle samet);
            # taaza wala hi sahi mana jayega agar dono mein ho.
            merged = dict(rows)
            open_epoch = None
            for b in fresh:
                epoch = int(b["dt"].timestamp())
                merged[epoch] = [b["open"], b["high"], b["low"],
                                 b["close"], b.get("tickVolume") or 0]
                if b.get("isOpen"):
                    open_epoch = epoch
            bars = []
            for epoch in sorted(merged)[-HISTORY_CAPS[iv]:]:
                o, h, l, c, v = merged[epoch]
                bars.append({
                    "dt": datetime.fromtimestamp(epoch, tz=timezone.utc),
                    "open": o, "high": h, "low": l, "close": c,
                    "tickVolume": v, "isOpen": epoch == open_epoch})
            if bars:
                out[iv] = bars
        _save_locked()
        return out
