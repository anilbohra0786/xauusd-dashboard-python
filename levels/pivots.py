# -*- coding: utf-8 -*-
# levels/pivots.py - Pivot levels: Classic, Fibonacci, Camarilla (kal ke high/low/close se).

def pivots(prev_day):
    h, l, c = prev_day["high"], prev_day["low"], prev_day["close"]
    p = (h + l + c) / 3
    rng = h - l
    classic = {"P": p, "R1": 2 * p - l, "R2": p + rng, "R3": h + 2 * (p - l),
               "S1": 2 * p - h, "S2": p - rng, "S3": l - 2 * (h - p)}
    fib = {"P": p, "R1": p + 0.382 * rng, "R2": p + 0.618 * rng, "R3": p + rng,
           "S1": p - 0.382 * rng, "S2": p - 0.618 * rng, "S3": p - rng}
    cam = {"P": p, "R1": c + rng * 1.1 / 12, "R2": c + rng * 1.1 / 6, "R3": c + rng * 1.1 / 4,
           "S1": c - rng * 1.1 / 12, "S2": c - rng * 1.1 / 6, "S3": c - rng * 1.1 / 4}
    rnd = lambda d: {k: round(v, 2) for k, v in d.items()}
    return {"Classic": rnd(classic), "Fibonacci": rnd(fib), "Camarilla": rnd(cam)}
