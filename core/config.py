# -*- coding: utf-8 -*-
# core/config.py - Saari settings ek jagah: port, timeframes, Supertrend settings,
# sessions aur data wale URLs. Kuch badalna ho to pehle yahan dekho.
import os
import sys
from datetime import timezone, timedelta

# Data kahan se aata hai (URLs)
BIQUOTE_API = "https://biquote.io/api"
FF_CALENDAR_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
FRED_DGS10_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10"
TREASURY_YIELD_URL = "https://home.treasury.gov/sites/default/files/interest-rates/yield.xml"


IST = timezone(timedelta(hours=5, minutes=30))
UTC = timezone.utc
# Project ki root directory (core folder se ek uper) - static files yahin hain
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("PORT") or (sys.argv[1] if len(sys.argv) > 1 else 8765))

SETTINGS = [(20, 2), (10, 1), (10, 2), (20, 3)]
# label -> (biquote interval, aggregate factor, minutes per candle)
TIMEFRAMES = [
    ("3m", "1m", 3, 3), ("5m", "5m", 1, 5), ("15m", "15m", 1, 15),
    ("30m", "30m", 1, 30), ("45m", "15m", 3, 45), ("1h", "1h", 1, 60),
    ("4h", "4h", 1, 240), ("1d", "1d", 1, 1440),
    # 1w/1M: biquote par weekly/monthly interval nahi hai, isliye ye
    # 1d bars ko jodkar bante hain (factor 0 = calendar aggregation,
    # core/data_feed.py ka aggregate_calendar). Week Somvaar se,
    # month calendar month se. Minutes sirf order/sort ke liye hain.
    ("1w", "1d", 0, 10080), ("1M", "1d", 0, 43200),
]
TF_MIN = {t[0]: t[3] for t in TIMEFRAMES}
SESSIONS = [("Tokyo", 0, 9), ("London", 7, 16), ("New York", 13, 22), ("Sydney", 21, 6)]
