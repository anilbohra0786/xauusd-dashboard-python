# -*- coding: utf-8 -*-
# indicators/adx.py - ADX (9) calculation aur uski indicator row.

def adx_row(bars):
    closes = [b["close"] for b in bars]
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    period = 9
    if len(bars) > period * 2:
        tr_s = pdm_s = mdm_s = 0.0
        dxs = []
        for i in range(1, len(bars)):
            up = highs[i] - highs[i - 1]; down = lows[i - 1] - lows[i]
            pdm = up if up > down and up > 0 else 0.0
            mdm = down if down > up and down > 0 else 0.0
            tr = max(highs[i] - lows[i], abs(highs[i] - closes[i - 1]), abs(lows[i] - closes[i - 1]))
            if i <= period:
                tr_s += tr; pdm_s += pdm; mdm_s += mdm
            else:
                tr_s = tr_s - tr_s / period + tr
                pdm_s = pdm_s - pdm_s / period + pdm
                mdm_s = mdm_s - mdm_s / period + mdm
                pdi = 100 * pdm_s / tr_s if tr_s else 0
                mdi = 100 * mdm_s / tr_s if tr_s else 0
                dxs.append(100 * abs(pdi - mdi) / (pdi + mdi) if (pdi + mdi) else 0)
        adx = sum(dxs[-period:]) / len(dxs[-period:]) if dxs else 0
        pdi = 100 * pdm_s / tr_s if tr_s else 0
        mdi = 100 * mdm_s / tr_s if tr_s else 0
        action = "Neutral" if adx < 20 else ("Bullish" if pdi > mdi else "Bearish")
    else:
        adx, action = 0.0, "Neutral"
    return ("ADX(9)", adx, action)
