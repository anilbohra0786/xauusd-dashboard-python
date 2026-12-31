XAUUSD LIVE DASHBOARD - PYTHON + HTML PROJECT (poora dashboard, har feature ke saath)
====================================================================================

YE KYA HAI?
-----------
Ye aapke XAUUSD Live Dashboard ka alag Python + HTML project hai.
Jo dashboard Muse app mein chalta hai, wahi poora dashboard is
directory mein hai - koi feature chhoota nahi hai. Home page ke saath wahi
11 pages:
Home, Chart, Market View, News, Indicators, SMC + Levels,
Demand/Supply, Sessions, Open Positions,
Orderbook (keval aaj ki date), Alerts (keval ENTRY/EXIT, aaj ke),
Backtest (testing lab - koi bhi indicator/strategy test karo)

VIEW (NAYA MISSION CONTROL LAYOUT - photo example jaisa):
- Left side dark sidebar: grouped menu (Overview / Markets /
  Trading) - hosted live dashboard jaisa hi structure, active page highlighted, neeche Live
  status, price aur Refresh button.
- Uper gradient hero header: title, chips aur badi price.
- Uske neeche 6 stat cards: Price (din ka change), Aaj ka
  Range, Market Bias, Open PnL, News Bias, DXY.
- Home page pehle khulta hai: chart + right side panels
  (Trend State, Last Signal, Open Positions) aur neeche har
  page ke bade navigation cards.
- Chart page par bhi right side wahi 3 panels, chart ke
  neeche tick-volume bars.
- Sidebar ke baad content poori chaudai use karta hai,
  beech mein narrow column nahi. Mobile par sidebar uper
  horizontal menu ban jata hai.
- Saare 11 pages/features pehle jaise hi hain, kuch miss nahi.
- DESIGN PARITY: poore dashboard ka ek hi design system hai
  (style.css ke uper design tokens): ek hi font
  (system-ui stack - pages, button, input aur chart labels
  sab par), ek hi rang palette
  (dark navy background, sunahra gold, hara BUY, laal SELL),
  panel ke kinare 16px, andar ke box 12px, pill/button
  gol (999px). Home, Chart, Market View, News, Indicators,
  SMC + Levels, Demand/Supply, Sessions, Open Positions,
  Orderbook, Alerts aur Backtest - har page yahi card/heading/table/
  button style use karta hai, taaki Python wala aur live
  dashboard same-to-same lagein.
- FONT SIZE (keval Python wala bada hai): Anil ke instruction
  par (30 Dec 2026, "keval py wale me na ki live me") is
  Python dashboard ka font scale thoda bada hai taaki achhe
  se dikhe - body 17px, heading 20px, table/row/nav 16px,
  muted note 14px, stat value 28px, chart label 15px,
  sidebar 264px chauda. Live dashboard purane chhote scale
  (body 15px) par hi hai. Ye jaan-bujh kar difference hai,
  galti nahi - parity kaam mein Python ka font wapas chhota
  mat karna aur live ka font bada mat karna.

1d DATA CACHE (naya fix):
- 1d (daily) candles din mein ek baar badalte hain, isliye 1d
  history 1 ghante cache mein rehti hai. Har 10-second refresh
  par 1d dobara fetch nahi hota, isliye slow 1d source se
  "purana data" wala error nahi aayega. Aaj ki daily candle ka
  close live price se update hota rehta hai.

PURANI DIRECTORY SE UPDATE KAR RAHE HO TO:
1. Pehle purani dashboard wali directory DELETE kar do (us par
   nayi files copy/overwrite mat karo, purani files reh jayengi
   to purana view aa sakta hai).
2. Is nayi zip ko extract karke nayi directory chalao
   (start.bat double-click).
3. Agar browser mein phir bhi purana narrow view dikhe to
   browser mein Ctrl+F5 dabao - ye purani cached design ko
   saaf karke nayi design load karega.
   (Is version mein cache-busting bhi hai: design files par
   version laga hai aur server browser ko purani design cache
   se uthane hi nahi deta.)

Har slide mein kya hai:
- Chart: TradingView style candlestick 3m-1M (3m 5m 15m 30m 45m
  1h 4h 1d 1w 1M) - hari/laal bhari candles, halki grid, right
  side price scale, neeche time scale aur alag hisse mein
  tick-volume bars. Mouse ghumane par dotted crosshair, right
  scale par price label, neeche time label, aur uper-left OHLC
  legend (XAUUSD, timeframe, O H L C aur change points + % mein;
  crosshair wali candle ka, warna aakhri candle ka) chalu
  indicators ke value ke saath. Last price ki dotted line aur
  right scale par rang wala label (uper hara, neeche laal)
  candle band hone ke countdown ke saath. Drag karke chart
  aage-peeche (pan), mouse wheel ya pinch se zoom, double-click
  se reset - zoom/pan ki haalat 10-second refresh par reset nahi
  hoti, aur aakhri candle par ho to nayi candle par chart khud
  aage badhta hai. Chart ka code alag chart.js file mein hai.
  Chart ke uper keval naam ke saath do select hain: "Timeframe"
  select (3m se 1M tak, chuna hua timeframe saaf dikhta hai) aur
  "Indicator / Strategy" select, jisme har indicator/strategy
  tick karke on/off kar sakte ho (uper "13 / 13 on" count dikhta
  hai): ST (20, 2), ST (10, 1), ST (10, 2), ST (20, 3), VWAP,
  EMA 9, EMA 21, EMA 50, EMA 200, Order Blocks, FVG, Levels,
  Fibonacci. Har tick sirf apni cheez on/off karta hai (jaise
  EMA 9 band karne se sirf EMA 9 line hategi). Timeframe button
  aur indicator pill ki pattiyan hata di gayi hain, isliye chart
  thoda bada dikhta hai. Haalat 10-second refresh par bani rehti hai.
  Indicator / Strategy select ke aage "Candles shown" slider hai
  (50 se 500, photo jaisa): slider ghumate hi chart par dikhne
  wali candle sankhya turant badal jati hai, uper number bhi saath
  badalta hai. Mouse wheel/pinch zoom bhi wahi sankhya badalta hai,
  isliye slider aur zoom hamesha ek hi sankhya dikhate hain.
  Chart ke paas har timeframe par 500 candle tak ka data hai jahan
  history milti hai (1d par 500 hain). Sach ye hai ki data source
  (biquote) par purani history ki had hai - jaise 15m par ~193,
  5m par ~289, 1w par ~85, 1M par ~20 candle hi milti hain, aur
  purani date maangne par bhi usse peeche ka data nahi milta.
  Jahan 500 se kam hain wahan chart ke uper saaf note aata hai
  "is timeframe par X candle hi milti hain". Dashboard chalte
  rehne par band candles aapke computer par judti rehti hain
  (history file: %USERPROFILE%\.xauusd-dashboard\history.json -
  dashboard wali directory ke baahar hai, isliye nayi zip ke liye
  purani directory delete karne par history nahi udti; reset
  karna ho to ye file delete kar do), isliye samay ke saath
  intraday timeframes par bhi 500 candle ho jayengi. Ye jama
  history sirf chart ke liye hai - indicators, positions aur
  alerts ka hisaab pehle jaisa hi taaza data par hota hai.
  Fibonacci lines rang-birangi zones ke saath, har line par
  label (jaise Fib 0.618 - price).
- Market View: uper bada bias badge (NEUTRAL / BUY / SELL /
  Strong BUY / Strong SELL, rang ke gole ke saath), beech mein
  "Overall bias — lean ..." aur Score / 10, Price, ATR(15m),
  right mein badi sunahri price, neeche laal-se-hara gradient
  patti score marker ke saath (Strong SELL — Neutral — Strong BUY)
  aur live session + news overall impact ki line. Uske neeche
  combined bias score ki wajah, entry zone, SL (points
  aur 0.01 lot par $ risk), Target 1/2, RR, invalidation, aane wali
  red-folder news ki warning, DXY live, US 10Y yield (FRED/US Treasury daily,
  date ke saath).
  Risk Calculator photo jaisa hai: uper BUY/SELL pill button aur
  "Market View se bharo" button (dabane par entry/SL/target
  Market View ke current plan se bhar jate hain, direction bias
  ke hisaab se), teen column ke bade input box (Entry price,
  SL price, Target price, Lot size, Account balance ($),
  Risk % (account ka)), aur neeche hisaab ke box: Risk (points)
  aur Risk $ laal, Reward (points) aur Reward $ hara, RR ratio,
  Suggested lot sunahra. XAUUSD: 1.00 lot = 100 oz, $1 move =
  $100; 0.01 lot par $1 move = $1. Entry/SL/target badalte hi
  hisaab turant update hota hai aur 10-second refresh par bhare
  hue number reset nahi hote. Suggested lot risk $ (balance x
  risk%) / (risk points x 100) hai, 0.01 ke step par neeche ki
  taraf, taaki asal risk budget se uper na jaye.
- Indicators: 17 rows (4 Supertrend, EMA 9/21/50/200, VWAP, RSI,
  ATR, STOCH, STOCH RSI, ADX, UO, ROC, WillR) x 10 timeframe
  (3m 5m 15m 30m 45m 1h 4h 1d 1w 1M), value + action, counts.
  1w (weekly) aur 1M (monthly) candles daily bars ko jodkar
  banti hain - week Somvaar se, month calendar month se, chal
  rahi candle live price se update hoti hai. Monthly par abhi
  ~19 band candles hi hain, isliye jahan data kam hai (jaise
  1M par ST 20 wali settings, UO, Stoch RSI) wahan galat value
  ki jagah "Data kam" aata hai, aur lambe EMA (Ema_200 1w/1M,
  Ema_50 1M) par "approx (data kam)" note aata hai.
- SMC + Levels: Internal/Swing BOS-CHoCH har timeframe par 1w/1M samet (bias,
  level, IST time), recent events, Fibonacci Retracement table
  (0, 0.236, 0.382, 0.5, 0.618, 0.786, 1 - recent bade swing
  high/low se, swing ki price aur IST time ke saath, sabse paas
  wala level highlight), important support/resistance
  (day H/L, kal ka H/L/C, aaj ka open, round 25, pivots, Fib
  levels, EQH/EQL, OB/FVG, equilibrium),
  Classic/Fibonacci/Camarilla pivot table,
  Internal + Swing Order Blocks (zone, doori, Fresh/Touched),
  FVG zones, Premium/Discount.
- Demand/Supply: tick-volume profile (aaj + pichhle ~30 din), POC,
  ranked zones volume share % ke saath. Estimate hai, exact
  pending orders nahi.
- Sessions: Tokyo/London/New York/Sydney live status, IST time,
  session high/low, first-candle breakout levels 3m/5m/15m teeno
  par, LONG/SHORT liya ya nahi, agle session ka countdown.
- News: overall impact, ForexFactory USD red-folder calendar
  (aaj + agle 3 din), gold headlines 5-level impact (Strong
  Bullish/Bullish/Neutral/Bearish/Strong Bearish) + ek line ki
  Hinglish summary + source + IST time, click par story khulti hai.
  News background preload, cached pehle, Retry button.
- Open Positions: saari open simulated strategy positions
  (Supertrend/Session/VWAP group-wise), Entry/SL/PnL points + $
  (0.01 lot), totals, LONG/SHORT count.
- Orderbook: keval current date (IST) ki trades jinki entry aur
  exit dono aaj ki hon, date heading, newest pehle, win rate,
  total PnL, best/worst, strategy breakdown, open-today count.
  IST midnight par khud empty ho jata hai.
- Alerts: keval ENTRY/EXIT exact format mein, keval aaj ke,
  newest pehle, strategy filter. Koi SL UPDATE nahi.
- Backtest: do hisse hain. Dono mein bada gold "Backtest chalao"
  button hai (dabate hi taaza data lekar poora hisaab dobara
  banta hai, khatm par samay ke saath "ho gaya" dikhta hai;
  setting badalne par nateeja apne-aap bhi badalta hai) aur
  "Kahan se / Kahan tak" date chunav hai (IST date, trade exit
  se gina; date asal data se bahar ho to saaf note aata hai ki
  asal data kab se kab tak hai). (1) Taiyaar strategy -
  Supertrend chaaro setting alag-alag, Session, VWAP, ya sab
  ek saath; timeframe 3m-1M (VWAP 3m-45m, Session 3m/5m/15m),
  samay pichhla 1/7/30 din, jitna data hai, ya apni date.
  (2) Testing Lab -
  apni strategy banao: Supertrend (apni period/multiplier),
  EMA crossover (apni period), Price vs EMA, RSI, RSI trend,
  VWAP, Session breakout, SMC structure, Stochastic,
  Stochastic RSI, ADX, Ultimate Oscillator, ROC, Williams %R,
  Pivot breakout, Fibonacci level, Demand/Supply zone - har
  ek ke number khud badal sakte ho, 3 shart tak AND/OR se
  jod sakte ho, timeframe 3m-1M, samay, lot size, SL/target
  points aur trailing SL on/off. Setting naam dekar save bhi
  hoti hai (browser mein) aur ek setting ko A mein rakh kar
  dusri se tulna bhi hoti hai. Nateeja dono mein wahi: kul
  trades, win rate, kul PnL points + $ (chune lot par), sabse
  badi jeet/haar, profit factor, ausat, lagatar haar, equity
  curve (peak se niche wala hissa laal), alag drawdown curve
  aur sabse bada drawdown kab se kab tak, monthly heatmap
  (saal x mahina, har mahine ka PnL/trades/win%, saal ka kul),
  trade list (IST, aakhri 200 dikhte hain, hisaab sab par).
  Keval band trades gine jate hain. Dhyaan: dashboard ke paas
  purana data seemit hai (3m ~100 candle, 15m ~193, 1d ~500;
  chalte rehne par history judti hai), isliye dashboard wala
  backtest chhota hai aur spread/slippage isme nahi gina gaya.
  5 saal wala bada backtest alag report mein hai (OANDA M1 data
  par; Dukascopy download dheema chal raha hai, uski report
  abhi nahi aayi).

Refresh: har 10 second apne aap update (news har 60 second).
Ruk jaye to uper wala Refresh button dabao - atki request band
hokar turant taaza data aayega aur loop wapas start ho jayega.

Strategy rules wahi: Supertrend keval candle close par, ab 1w/1M par bhi
(weekly flip hafte mein ek baar, monthly mahine mein ek baar); Session
first-candle breakout, max 1 long + 1 short per session, trailing
SL, exit SL hit hote hi live; VWAP reversal, trailing SL, exit
SL hit par live. Session/VWAP exit time asal SL-hit minute se
aata hai. VWAP tick-volume, UTC din anchor - TradingView se
halka farak ho sakta hai.

Data internet se live aata hai (biquote.io + news channels +
ForexFactory + FRED). Koi data fake nahi - na mile to "live data
nahi mil raha" saaf dikhega, baaki slides chalti rahengi.

KAISE CHALAYE? (Windows)
------------------------
1. Poori folder kahin bhi rakho (Desktop par bhi chalega).
2. "start.bat" par double-click karo.
3. Browser mein dashboard khul jayega: http://localhost:8765
   Na khule to khud browser mein ye likho.
Pehli baar data aane mein 10-30 second lag sakte hain.

PYTHON CHAHIYE
--------------
Python 3 chahiye (free hai). Pip install ki zarurat nahi, sirf
standard library use hoti hai. Python na ho to start.bat bata
dega aur download page khol dega: https://www.python.org/downloads/
Install karte time "Add python.exe to PATH" tick zaroor lagana.

BAND KAISE KARE?
----------------
Kaali window mein Ctrl+C dabao ya window band kar do.

PORT BADALNA HO TO?
-------------------
    python server.py 9000
Phir browser mein: http://localhost:9000

FOLDERS - HAR CHEEZ APNE FOLDER MEIN, SAB SEPARATE
---------------------------------------------------
Har cheez ka alag folder hai aur us folder mein uski .py files
hain, taaki kisi ek file par load na ho aur kuch badalna ho to
seedha usi folder/file mein jao. Supertrend ki chaaro settings
bhi alag-alag files mein hain.

Folder/File                    | Kis kaam ka hai
-------------------------------+----------------------------------
server.py                      | Sirf entry point: server start,
                               | routes, static files
start.bat                      | Double-click chalane wali file
index.html / app.js / chart.js / style.css| Page, slides ka code, TradingView-style chart, design
core/                          | Buniyaadi cheezein
  config.py                    |   Settings: port, timeframes, URLs
  cache.py                     |   Cache-first system (fast poll)
  data_feed.py                 |   biquote se candles laana, retry
  history_cache.py             |   Chart ki 500 candle history
                               |   computer par jama karna
  timeutil.py                  |   Candle close time, IST format
indicators/                    | Har indicator alag file mein
  ema.py / vwap.py / rsi.py    |   EMA, VWAP, RSI
  atr.py / stoch.py            |   ATR, Stochastic
  stoch_rsi.py / adx.py        |   Stoch RSI, ADX
  ultimate_oscillator.py       |   UO
  roc.py / williams_r.py       |   ROC, Williams %R
  technical.py                 |   Technical Summary ki 8 rows jodna
supertrend/                    | Chaaro settings alag-alag
  base.py                      |   Common calculation + trades
  st_20_2.py                   |   Setting (20, 2)
  st_10_1.py                   |   Setting (10, 1)
  st_10_2.py                   |   Setting (10, 2)
  st_20_3.py                   |   Setting (20, 3)
strategies/                    | Trading strategies
  session_strategy.py          |   Forex Sessions breakout
  vwap_strategy.py             |   VWAP Reversal
  positions.py                 |   Open positions, orderbook, alerts
  common.py                    |   PnL, SL-hit minute jaise helper
smc/                           | Smart Money Concepts
  structure.py                 |   BOS/CHoCH, bias, premium/discount
  order_blocks.py              |   Order Blocks (Fresh/Touched)
  fvg.py                       |   Fair Value Gaps
  eqh_eql.py                   |   Equal Highs / Equal Lows
levels/                        | Levels
  important_levels.py          |   Support/resistance levels
  pivots.py                    |   Classic/Fibonacci/Camarilla pivots
  fibonacci.py                 |   Fibonacci Retracement levels
                               |   (recent bade swing se)
volume_profile/                | Demand/Supply zones
  demand_supply.py             |   Tick-volume profile + POC
sessions/                      | Sessions tab
  sessions.py                  |   Live status, breakout, countdown
market_view/                   | Market View tab
  market_view.py               |   Bias, entry zone, SL, targets
macro/                         | Gold ke bahari drivers
  dxy.py                       |   DXY dollar index live
  us10y.py                     |   US 10Y yield (daily)
news/                          | News tab
  headlines.py                 |   RSS headlines laana, filter
  impact.py                    |   Gold impact + Hinglish summary
  calendar.py                  |   ForexFactory calendar, warning
backtest/                      | Backtest page
  backtest.py                  |   Closed trades ko strategy +
                               |   timeframe hisaab se baantna
dashboard/                     | Sab jodna
  dashboard.py                 |   Pura /api/dashboard data banana
README.txt                     | Ye file

Directory self-contained hai, copy karke kahin bhi chalegi.
Sirf Python 3 standard library hai, pip install kuch nahi.
Python 3.9 par bhi chalta hai.

DHYAAN DO
---------
- Open Positions/Orderbook/Alerts strategy signal trades hain,
  MT5 ki real positions nahi.
- Demand/Supply estimate hai, exact pending orders nahi.
- Market View analysis hai, final decision aapka. SL zaroor lagao.
- News impact rule-based hai, Muse app wali news se halka farak
  ho sakta hai.
- US 10Y FRED/US Treasury se daily aata hai (date dikhti hai), live tick nahi.
  FRED slow ho to ye value der se bharti hai, dashboard rukta nahi.
