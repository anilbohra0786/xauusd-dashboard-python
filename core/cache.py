# -*- coding: utf-8 -*-
# core/cache.py - Cache-first system: taaza data turant, purana ho to background
# mein refresh. Isse 10-sec poll slow fetch par kabhi atakta nahi.
import threading
import time


_cache = {}
_cache_lock = threading.Lock()

_refreshing = set()
def cached_swr(key, ttl, fn, force=False, wait=True):
    """Cache-first: taaza cache turant, purana ho to background mein refresh.
    Isse 10-sec poll kabhi slow fetch par atakta nahi, Updated time aage badhta rehta hai."""
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
    if hit and not force and now - hit[0] < ttl:
        return hit[1]
    if hit and not force:
        with _cache_lock:
            if key not in _refreshing:
                _refreshing.add(key)
                def _bg():
                    try:
                        val = fn()
                        with _cache_lock:
                            _cache[key] = (time.time(), val)
                    except Exception:
                        pass
                    finally:
                        with _cache_lock:
                            _refreshing.discard(key)
                threading.Thread(target=_bg, daemon=True).start()
        return hit[1]
    if not wait:
        with _cache_lock:
            if key not in _refreshing:
                _refreshing.add(key)
                def _bg2():
                    try:
                        val = fn()
                        with _cache_lock:
                            _cache[key] = (time.time(), val)
                    except Exception:
                        pass
                    finally:
                        with _cache_lock:
                            _refreshing.discard(key)
                threading.Thread(target=_bg2, daemon=True).start()
        return None
    val = fn()
    with _cache_lock:
        _cache[key] = (time.time(), val)
    return val

def cached(key, ttl, fn):
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]
    val = fn()
    with _cache_lock:
        _cache[key] = (now, val)
    return val
