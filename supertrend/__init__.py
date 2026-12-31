# -*- coding: utf-8 -*-
# supertrend folder - chaaro settings alag-alag files mein: (20,2), (10,1), (10,2), (20,3) + base calculation.

from supertrend import st_10_1, st_10_2, st_20_2, st_20_3

# Dashboard ke order mein chaaro settings
ALL = [st_20_2, st_10_1, st_10_2, st_20_3]
# Indicators tab ke rows ka order (pehle jaisa)
INDICATOR_ORDER = [st_10_1, st_10_2, st_20_2, st_20_3]
