# -*- coding: utf-8 -*-
# core/data_feed.py - Internet se data laana: biquote se candles fetch, retry,
# 3m/45m aggregation aur saare timeframes ek saath load karna. Chart ke
# liye purani history core/history_cache.py se judti hai (500 candle tak).
import json
import shutil
import threading
import subprocess
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from core.config import BIQUOTE_API, TIMEFRAMES, UTC
from core.history_cache import merge_history


def http_get(url, timeout=12):
    # Windows 10/11 mein curl.exe pehle se hota hai aur kuch networks par
    # urllib se zyada reliable hai; na ho to urllib fallback hai.
    curl = shutil.which("curl")
    if curl:
        out = subprocess.run(
            [curl, "-sS", "-L", "--compressed", "--max-time", str(timeout),
             "-A", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) XAUUSD-Dashboard/1.0", url],
            capture_output=True, timeout=timeout + 5)
        if out.returncode == 0 and out.stdout:
            return out.stdout
        raise RuntimeError(out.stderr.decode("utf-8", "replace")[:200] or "curl fail")
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) XAUUSD-Dashboard/1.0",
        "Accept": "application/json, text/xml, */*",
    })
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()

def fetch_bars(symbol, interval, timeout=15, attempts=3):
    url = f"{BIQUOTE_API}/{symbol}/ohlc?interval={interval}&limit=600"
    last_err = None
    for attempt in range(attempts):
        try:
            data = json.loads(http_get(url, timeout=timeout).decode("utf-8", "replace"))
            break
        except Exception as e:
            last_err = e
            time.sleep(1 + attempt)
    else:
        raise last_err
    bars = []
    for b in data.get("bars", []):
        dt = datetime.fromisoformat(b["openTime"].replace("Z", "+00:00"))
        bars.append({"dt": dt, "open": float(b["open"]), "high": float(b["high"]),
                     "low": float(b["low"]), "close": float(b["close"]),
                     "tickVolume": float(b.get("tickVolume") or 0),
                     "isOpen": bool(b.get("isOpen"))})
    bars.sort(key=lambda x: x["dt"])
    return bars

# --- 1d (daily) bars ka lamba cache ---
# Daily candles din mein ek baar badalte hain, sirf aaj ki candle live hai.
# Isliye 1d history 1 ghante cache mein rehti hai; har 10-sec refresh par
# 1d dobara fetch nahi hota. Cache purana ho to background mein refresh
# hota hai aur tab tak purana sahi data hi use hota hai - error nahi
# dikhta. Error sirf tab jab 1d data kabhi mila hi na ho.
DAILY_CACHE_TTL = 3600          # 1 ghanta
DAILY_RETRY_GAP = 60            # background retry ke beech kam se kam itna gap
_daily = {"ts": 0, "bars": None, "last_try": 0, "refreshing": False}
_daily_lock = threading.Lock()

def _copy_bars(bars):
    return [dict(b) for b in bars]

def _fetch_daily():
    # Slow source ke liye zyada timeout + ek retry
    return fetch_bars("XAUUSD", "1d", timeout=25, attempts=2)

def get_daily_bars():
    now = time.time()
    with _daily_lock:
        bars = _daily["bars"]
        fresh = bars and (now - _daily["ts"] < DAILY_CACHE_TTL)
        if fresh:
            return _copy_bars(bars)
        if bars:
            # Purana sahi data hai: turant wahi do, background mein refresh karo
            if not _daily["refreshing"] and now - _daily["last_try"] >= DAILY_RETRY_GAP:
                _daily["refreshing"] = True
                _daily["last_try"] = now
                def _bg():
                    try:
                        new = _fetch_daily()
                        if new:
                            with _daily_lock:
                                _daily["bars"] = new
                                _daily["ts"] = time.time()
                    except Exception:
                        pass  # purana data chalta rahega, error nahi dikhega
                    finally:
                        with _daily_lock:
                            _daily["refreshing"] = False
                threading.Thread(target=_bg, daemon=True).start()
            return _copy_bars(bars)
    # Cache khaali hai (pehli baar): abhi fetch karo, fail ho to error upar jayega
    bars = _fetch_daily()
    with _daily_lock:
        _daily["bars"] = bars
        _daily["ts"] = time.time()
        _daily["last_try"] = time.time()
    return _copy_bars(bars)


def aggregate(bars, step_min):
    groups = {}
    for b in bars:
        epoch_min = int(b["dt"].timestamp()) // 60
        key = (epoch_min // step_min) * step_min
        groups.setdefault(key, []).append(b)
    out = []
    for key in sorted(groups):
        g = groups[key]
        out.append({"dt": datetime.fromtimestamp(key * 60, tz=UTC),
                    "open": g[0]["open"], "close": g[-1]["close"],
                    "high": max(x["high"] for x in g), "low": min(x["low"] for x in g),
                    "isOpen": g[-1]["isOpen"],
                    "tickVolume": sum(x["tickVolume"] for x in g)})
    return out

def _period_start(dt, label):
    """1w = us hafte ka Somvaar, 1M = month ki 1 tareekh (UTC)."""
    d = dt.date()
    if label == "1w":
        d = d - timedelta(days=d.weekday())
    else:
        d = d.replace(day=1)
    return datetime(d.year, d.month, d.day, tzinfo=timezone.utc)

def aggregate_calendar(daily, label):
    """1d bars jodkar weekly (Somvaar se) / monthly (calendar month)
    candles. Chal raha period isOpen hai - uski candle live price se
    update hoti hai kyunki aaj ki 1d candle pehle hi live update ho
    chuki hoti hai. Period khatam hote hi candle band mani jati hai."""
    groups = {}
    for b in daily:
        groups.setdefault(_period_start(b["dt"], label), []).append(b)
    now_start = _period_start(datetime.now(timezone.utc), label)
    out = []
    for key in sorted(groups):
        g = groups[key]
        out.append({"dt": key, "open": g[0]["open"], "close": g[-1]["close"],
                    "high": max(x["high"] for x in g),
                    "low": min(x["low"] for x in g),
                    "isOpen": key >= now_start or any(x["isOpen"] for x in g),
                    "tickVolume": sum(x["tickVolume"] for x in g)})
    return out

def _build_tfs(raw):
    """Raw interval bars se timeframe bars (3m/45m aggregation,
    1w/1M calendar candles) - closed aur saare (open samet) alag."""
    tfs = {}
    for label, iv, factor, mins in TIMEFRAMES:
        bars = raw.get(iv)
        if isinstance(bars, Exception) or not bars:
            continue
        if factor == 0:      # 1w/1M: 1d bars se calendar candles
            bars = aggregate_calendar(bars, label)
        elif factor > 1:
            bars = aggregate(bars, mins)
        closed = [b for b in bars if not b["isOpen"]]
        tfs[label] = {"all": bars, "closed": closed}
    return tfs

def load_all():
    """Saare timeframes ke bars (closed + current open candle alag),
    aur chart ke liye jama history wale badhe hue bars (chart_tfs).
    Indicators/positions/alerts taaza tfs par hi bante hain; chart_tfs
    sirf chart par zyada candle dikhane ke liye hai."""
    intervals = ["1m", "5m", "15m", "30m", "1h", "4h", "1d"]
    raw = {}
    def job(iv):
        try:
            if iv == "1d":
                return iv, get_daily_bars()
            return iv, fetch_bars("XAUUSD", iv)
        except Exception as e:
            return iv, e
    with ThreadPoolExecutor(max_workers=7) as ex:
        for iv, res in ex.map(job, intervals):
            raw[iv] = res
    errors = [iv for iv, r in raw.items() if isinstance(r, Exception)]
    if len(errors) == len(intervals):
        raise RuntimeError("biquote.io se data nahi mila (internet check karo)")
    # current price: sabse fresh candle ka close
    price = None
    for iv in ("1m", "5m", "15m"):
        b = raw.get(iv)
        if isinstance(b, list) and b:
            price = b[-1]["close"]
            break
    # Aaj ki 1d candle cached history se aati hai; uska close/high/low
    # live price se update karo taaki daily chart aur day summary live rahen
    d = raw.get("1d")
    if price and isinstance(d, list) and d and d[-1].get("isOpen"):
        d[-1]["close"] = round(price, 2)
        d[-1]["high"] = max(d[-1]["high"], price)
        d[-1]["low"] = min(d[-1]["low"], price)
    tfs = _build_tfs(raw)
    # Chart history: taaza bars jama history mein milao (band candles
    # file mein bhi judti hain), phir unse timeframe bars banao.
    # Kisi interval ka fetch fail ho jaye to bhi purani jama history
    # se chart dikhta rahega.
    merged = merge_history(raw)
    chart_tfs = _build_tfs(merged)
    # Session/VWAP EXIT ka asal SL-hit minute dhoondhne ke liye sub-bars:
    # jama history wale 1m (biquote par taaza 1m keval ~5 ghante ka hai,
    # history se ~30 ghante tak banta hai) + 5m/15m fallback, taaki aaj
    # ke purane EXIT bhi candle-close time par na giren.
    sub_bars = {}
    for res, iv in ((1, "1m"), (5, "5m"), (15, "15m")):
        bars = merged.get(iv)
        if not bars and isinstance(raw.get(iv), list):
            bars = raw[iv]
        sub_bars[res] = bars or []
    return tfs, price, errors, sub_bars, chart_tfs
