# -*- coding: utf-8 -*-
# core/cache.py - Cache-first system: taaza data turant, purana ho to background
# mein refresh. Isse 10-sec poll slow fetch par kabhi atakta nahi.
#
# Single-flight (31 Dec 2026 fix): ek key ka build ek samay par keval
# EK baar chalta hai. Pehle load par server preload aur browser request
# dono ek saath wahi bhaari build (saare timeframe + news feed) chala
# dete the, isse computer par bojh dugna ho jata tha aur browser
# "This page isn't responding" dikha deta tha. Ab dusra caller chal
# rahe build ka intezaar karke wahi result le leta hai, naya build
# shuru nahi karta.
import threading
import time


_cache = {}
_cache_lock = threading.Lock()
_inflight = {}   # key -> {"event": Event, "value": ..., "error": ...}


def _build_once(key, fn):
    """key ka build single-flight chalao: pehla caller leader banta hai,
    baaki usi build ka result lete hain. (value, error) wapas."""
    with _cache_lock:
        job = _inflight.get(key)
        if job is None:
            job = {"event": threading.Event(), "value": None, "error": None}
            _inflight[key] = job
            leader = True
        else:
            leader = False
    if not leader:
        job["event"].wait()
        return job["value"], job["error"]
    try:
        job["value"] = fn()
        with _cache_lock:
            _cache[key] = (time.time(), job["value"])
    except Exception as e:   # error sab waiters ko milega, cache purana rahega
        job["error"] = e
    finally:
        with _cache_lock:
            _inflight.pop(key, None)
        job["event"].set()
    return job["value"], job["error"]


def _start_background(key, fn):
    with _cache_lock:
        if key in _inflight:
            return
    threading.Thread(target=_build_once, args=(key, fn), daemon=True).start()


def cached_swr(key, ttl, fn, force=False, wait=True):
    """Cache-first: taaza cache turant, purana ho to background mein refresh.
    Cache khaali ho (pehla load) to build ka intezaar karo - lekin build
    keval ek baar chalega, chahe kitne caller ek saath aayen."""
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
    if hit and not force:
        if now - hit[0] < ttl:
            return hit[1]
        _start_background(key, fn)   # purana data turant, taaza peeche
        return hit[1]
    if not wait:
        _start_background(key, fn)
        return hit[1] if hit else None
    value, error = _build_once(key, fn)
    if error is not None:
        if hit:
            return hit[1]   # build fail: purana sahi data hi do
        raise error
    return value


def cached(key, ttl, fn):
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]
    value, error = _build_once(key, fn)
    if error is not None:
        if hit:
            return hit[1]
        raise error
    return value
