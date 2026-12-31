"use strict";
const TABS = [
  {g:"Overview", icon:"🏠", name:"Home", desc:"Poora market ek nazar mein — price, bias, chart aur saare pages"},
  {g:"LIVE BOARD", icon:"🧱", name:"Live Order Block Board", desc:"Har timeframe (3m–1M) ka net score −100..+100 — strongest bullish/bearish ranked"},
  {g:"LIVE BOARD", icon:"📐", name:"Order Block Chart", desc:"SMC zones chart — OB, FVG, EQH/EQL liquidity, BOS/CHoCH, premium/discount (main Chart se alag)"},
  {g:"LIVE BOARD", icon:"🩻", name:"Market X-Ray", desc:"Har timeframe ek dot — score vs momentum, session x-ray ke saath"},
  {g:"Markets", icon:"📈", name:"Chart", desc:"Candlestick chart Supertrend, VWAP, EMA, OB, FVG, Fibonacci aur levels ke saath"},
  {g:"Markets", icon:"🧭", name:"Market View", desc:"Combined bias, entry zone, SL, targets aur risk calculator"},
  {g:"Markets", icon:"📰", name:"News", desc:"Gold headlines impact ke saath aur ForexFactory calendar"},
  {g:"Trading", icon:"📊", name:"Indicators", desc:"17 indicators × 10 timeframes (3m–1M), Bullish/Neutral/Bearish counts"},
  {g:"Trading", icon:"🧱", name:"SMC + Levels", desc:"BOS/CHoCH, order blocks, FVG, Fibonacci, pivots aur important levels"},
  {g:"Trading", icon:"🧲", name:"Demand/Supply", desc:"Tick-volume profile se demand aur supply zones (estimate)"},
  {g:"Trading", icon:"🌍", name:"Sessions", desc:"Tokyo, London, New York, Sydney — live status aur breakout levels"},
  {g:"Trading", icon:"📂", name:"Open Positions", desc:"Saari open strategy positions Entry, SL aur PnL ke saath"},
  {g:"Trading", icon:"📒", name:"Orderbook", desc:"Aaj ki closed trades, win rate aur strategy-wise result"},
  {g:"Trading", icon:"🔔", name:"Alerts", desc:"Aaj ke ENTRY aur EXIT alerts, exact format mein"},
];
const HOME_TAB = 0, BOARD_TAB = 1, OB_CHART_TAB = 2, XRAY_TAB = 3,
      CHART_TAB = 4, MARKET_TAB = 5, NEWS_TAB = 6,
      POSITIONS_TAB = 11, ALERTS_TAB = 13;
/* Home tab menu mein sabse uper hai (Anil ka order) aur
   dashboard Home par hi khulta hai, jaise pehle khulta tha.
   Uske baad LIVE BOARD group, phir baaki group waise hi. */
let activeTab = HOME_TAB, D = null, NEWS = null, chartTf = "15m";
/* Order Block Chart page ki APNI haalat - main chart (chartTf /
   overlays / candlesShown) se bilkul alag, taaki dono page ek
   doosre ko na badlein. Screenshot jaisa 1h se shuru; chaaro tick
   default on. 10-sec refresh/render par reset nahi hoti. */
let obTf = "1h";
const obLayers = {ob:true, fvg:true, liq:true, sr:true};
/* Chart overlay haalat — "Indicator / Strategy" select mein tick karke
   har cheez alag on/off hoti hai (rang ka gola + naam wahi dikhta hai).
   Ye global state hai, 10-sec refresh/render par reset nahi hota. */
const OVERLAY_DEFS = [
  {k:"st_20_2", label:"ST (20, 2)", color:"#2fbf9b"},
  {k:"st_10_1", label:"ST (10, 1)", color:"#58a6ff"},
  {k:"st_10_2", label:"ST (10, 2)", color:"#f0883e"},
  {k:"st_20_3", label:"ST (20, 3)", color:"#f778ba"},
  {k:"vwap",    label:"VWAP",       color:"#a371f7"},
  {k:"ema9",    label:"EMA 9",      color:"#39c5cf"},
  {k:"ema21",   label:"EMA 21",     color:"#a371f7"},
  {k:"ema50",   label:"EMA 50",     color:"#f0883e"},
  {k:"ema200",  label:"EMA 200",    color:"#f778ba"},
  {k:"ob",      label:"Order Blocks", color:"#3fb950"},
  {k:"fvg",     label:"FVG",        color:"#58a6ff"},
  {k:"levels",  label:"Levels",     color:"#f0b90b"},
  {k:"fib",     label:"Fibonacci",  color:"#22b8cf"},
];
const overlays = {};
OVERLAY_DEFS.forEach(d=>{ overlays[d.k]=true; });
/* "Candles shown" slider ki haalat (50-500, screenshot jaisa 300 se
   shuru) - chart par kitni candle dikhein. Global hai, 10-sec refresh
   par reset nahi hota. Wheel/pinch zoom bhi yahi badalta hai, taaki
   slider aur zoom kabhi alag-alag na dikhayein. */
let candlesShown = 300;
let candlesDragging = false;
/* Risk Calculator ki haalat global state mein hai, taaki 10-sec refresh/render
   par user ke bhare hue number reset na hon. Pehli baar Market View plan se
   bhar jata hai; uske baad sirf "Market View se bharo" dabane par badalta hai. */
const riskCalc = {ready:false, dir:"BUY", entry:"", sl:"", tg:"",
                  lot:"0.01", acc:"1200", pct:"1"};
/* Chart ke uper keval naam ke saath do select hain —
   "Timeframe" select aur "Indicator / Strategy" select (tick/on-off),
   aur Indicator select ke aage "Candles shown" slider (50-500).
   Timeframe button aur indicator pill ki pattiyan hata di gayi hain
   (Anil, 30 Dec 2026: "YE HTA DO AB JB SELECET KRNE KA OPTION H TO").
   Haalat global hai (chartTf / overlays / candlesShown), 10-sec
   refresh par bani rehti hai. Jahan 500 candle hi nahi hain wahan
   toolbar ke neeche saaf note aata hai kitni candle milti hain. */
let indMenuOpen = false;
window.setIndMenu = open => { indMenuOpen = open; };
/* Slider ghumate hi chart badle, bina poora page dobara banaye -
   warna slider hi dobara ban jayega aur drag toot jayega. */
window.setCandlesShown = (n, fromZoom) => {
  candlesShown = Math.max(10, Math.min(500, Math.round(n) || 300));
  Object.values(chartViews).forEach(v=>{ v.count = candlesShown; });
  const slider = document.querySelector("#candlesShown");
  if(slider) slider.value = Math.max(50, Math.min(500, candlesShown));
  const num = document.querySelector("#candlesShownNum");
  if(num) num.textContent = candlesShown;
  if(!fromZoom) drawChart();
};
window.candlesDrag = on => { candlesDragging = on; };
function chartToolbar(tfs){
  const onCount = OVERLAY_DEFS.filter(d=>overlays[d.k]).length;
  const chart = D.chart[chartTf] || {};
  /* Home aur Chart tab dono par candle note ek chhoti line mein
     hai (Anil, 31 Dec 2026: bada varnan chhota karo, Home wale
     chart mein bhi) - asal sankhya data se (available/candles)
     aati hai, hardcode nahi. Ye toolbar keval Home/Chart par hai. */
  const available = chart.available!==undefined ? chart.available
    : (chart.candles ? chart.candles.length : 0);
  const candleNote =
    `<div class="muted chartnote">${chartTf} par abhi ${available} candle ka data hai.</div>`;
  return `<div class="charttoolbar">
    <label class="ct-field"><span>Timeframe</span>
      <select class="ct-select" aria-label="Timeframe"
        onchange="setTf(this.value)">
        ${tfs.map(tf=>`<option value="${tf}" ${tf===chartTf?"selected":""}>${tf}</option>`).join("")}
      </select></label>
    <div class="ct-field"><span>Indicator / Strategy</span>
      <details class="indselect" ${indMenuOpen?"open":""}
        ontoggle="setIndMenu(this.open)">
        <summary aria-label="Indicator / Strategy">${onCount} / ${OVERLAY_DEFS.length} on ▾</summary>
        <div class="indmenu">
          ${OVERLAY_DEFS.map(d=>`<label class="inditem" style="--c:${d.color}">
            <input type="checkbox" ${overlays[d.k]?"checked":""}
              onchange="toggleOv('${d.k}')">
            <span class="ovdot"></span>${d.label}</label>`).join("")}
        </div>
      </details></div>
    <div class="ct-field candles-field">
      <div class="candles-head"><span>Candles shown</span>
        <b id="candlesShownNum">${candlesShown}</b><span></span></div>
      <input type="range" id="candlesShown" class="candles-slider"
        min="50" max="500" step="10" value="${Math.max(50,Math.min(500,candlesShown))}"
        aria-label="Candles shown"
        oninput="setCandlesShown(this.value)"
        onpointerdown="candlesDrag(true)"
        onpointerup="candlesDrag(false)" onchange="candlesDrag(false)">
    </div>
  </div>${candleNote}`;
}
let dashTimer=null, newsTimer=null, dashAbort=null, newsAbort=null, lastOkAt=0;
let dashLoading=false, newsLoading=false;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = (v,d=2) => v===null||v===undefined ? "—" : Number(v).toFixed(d);
const pnlCls = v => v>0 ? "green" : v<0 ? "red" : "grey";
const signed = v => (v>0?"+":"") + fmt(v);

function renderTabs(){
  let html="", lastGroup="";
  TABS.forEach((t,i)=>{
    if(t.g!==lastGroup){ html+=`<div class="navgroup">${t.g}</div>`; lastGroup=t.g; }
    html+=`<button class="tab ${i===activeTab?"active":""}" onclick="setTab(${i})">${t.icon} ${t.name}</button>`;
  });
  $("#tabs").innerHTML = html;
}
window.setTab = i => {
  activeTab=i;
  renderTabs(); renderStats(); render();
};
window.setTf = tf => { chartTf=tf; render(); };
window.toggleOv = k => { overlays[k]=!overlays[k]; render(); };
/* Order Block Chart ke apne controls (main chart se alag state) */
window.setObTf = tf => { obTf=tf; render(); };
window.toggleObLayer = k => { obLayers[k]=!obLayers[k]; render(); };

async function loadDashboard(force=false){
  /* Ek load chal raha ho to 10-sec tick naya load shuru na kare -
     request pile-up se page freeze hota tha (31 Dec 2026). Refresh
     (force) hamesha chalega, purani request abort karke. */
  if(dashLoading && !force) return;
  dashLoading=true;
  if(dashAbort) dashAbort.abort();
  const ctl = new AbortController(); dashAbort = ctl;
  try{
    const to = setTimeout(()=>ctl.abort(), 25000);
    const r = await fetch("/api/dashboard"+(force?"?force=1":""), {signal:ctl.signal});
    clearTimeout(to);
    const j = await r.json();
    if(j.error) throw new Error(j.error);
    D = j; lastOkAt = Date.now();
    $("#price").textContent = fmt(D.price);
    const sp=$("#sideprice"); if(sp) sp.textContent = fmt(D.price);
    $("#updated").textContent = "Updated " + D.updated_ist + " · 0s pehle";
    renderStats();
    const ls=$("#livestatus"); if(ls){ls.textContent="● Live · har 10 sec update"; ls.className="live";}
    render();
  }catch(e){
    if(e.name==="AbortError") return;
    const ls=$("#livestatus");
    if(ls){ls.textContent="Update ruka hai — dobara try ho raha hai"; ls.className="live stale";}
    $("#updated").textContent = "live data nahi mil raha — internet check karo, dobara try ho raha hai";
    if(!D) $("#content").innerHTML = `<div class="card err">live data nahi mil raha: ${esc(e.message)}<br><span class="muted">Internet connection check karo. Dashboard har 10 second mein dobara try karta hai, ya Refresh dabao.</span></div>`;
  }finally{ if(dashAbort===ctl) dashLoading=false; }
}
async function loadNews(force=false){
  if(newsLoading && !force) return;
  newsLoading=true;
  if(newsAbort) newsAbort.abort();
  const ctl = new AbortController(); newsAbort = ctl;
  try{
    const to = setTimeout(()=>ctl.abort(), 30000);
    const r = await fetch("/api/news"+(force?"?force=1":""), {signal:ctl.signal});
    clearTimeout(to);
    const j = await r.json();
    if(!j.error){ NEWS=j; try{localStorage.setItem("xauusd-news-cache", JSON.stringify(j));}catch(_){}
      renderStats();
      if(activeTab===NEWS_TAB || activeTab===HOME_TAB || activeTab===MARKET_TAB) render(); }
  }catch(e){ if(e.name!=="AbortError" && activeTab===NEWS_TAB) render(); }
  finally{ if(newsAbort===ctl) newsLoading=false; }
}
window.manualRefresh = () => {
  // Refresh = hard restart: atki request abort, turant fresh data, interval scratch se
  if(dashTimer) clearInterval(dashTimer);
  if(newsTimer) clearInterval(newsTimer);
  loadDashboard(true); loadNews(true);
  dashTimer = setInterval(()=>loadDashboard(false),10000);
  newsTimer = setInterval(()=>loadNews(false),60000);
};
window.retryNews = () => loadNews(true);
setInterval(()=>{ // Updated age counter
  if(D && lastOkAt){ const age=Math.round((Date.now()-lastOkAt)/1000);
    $("#updated").textContent = "Updated " + D.updated_ist + " · " + age + "s pehle";
    const su=$("#sideupdated"); if(su) su.textContent = "Updated " + age + "s pehle"; }
},1000);

function stat(v,l,cls=""){ return `<div class="stat"><div class="v ${cls}">${v}</div><div class="l">${l}</div></div>`; }
/* ---------- Uper wale stat cards (hero ke neeche) ----------
   Sirf Chart page par 7 card ek hi line mein hain (Anil, 31 Dec 2026:
   "Chart wale tab me jo bol rha vo hi kr na keval chart wale me
   last Signal (aaj) or Open Positions ye dono hta hi do 7 hi rhne
   do" - ye badlav keval Chart tab ke liye hai): pehle 6 stat card,
   phir Trend State. Last Signal (Aaj) aur Open Positions card Chart
   se hataye gaye hain. Chart par side panel nahi hain, isliye chart
   ko poori chaudaai milti hai.
   Home pehle jaisa hai: uper 6 card ki line, aur chart ke daayein
   taraf wahi teen side panel (Trend State, Last Signal, Open
   Positions - vHome dekho). Baaki pages par bhi uper wali line
   6 card ki hi rehti hai. */
function topStat(label,value,detail,cls=""){
  return `<div class="topstat ${cls}"><div class="ts-label">${label}</div>
    <div class="ts-value">${value}</div><div class="ts-detail">${detail}</div></div>`;
}
function renderStats(){
  const el=$("#statrow"); if(!el || !D) return;
  const ds=D.day_summary, m=D.market_view;
  const p=D.open_positions||[];
  const totalPnl=p.reduce((a,x)=>a+x.pnl,0);
  const longs=p.filter(x=>["BUY","LONG"].includes(x.position)).length;
  const chg = ds && ds.change!==null ? ds.change : null;
  const newsBias = NEWS ? NEWS.overall : "load ho raha hai";
  const newsCls = NEWS ? (NEWS.overall.includes("Bullish")?"good":NEWS.overall.includes("Bearish")?"bad":"") : "";
  const seven = activeTab===CHART_TAB;
  el.className = seven ? "statrow-seven" : "";
  let html =
    topStat("Price", fmt(D.price),
      chg===null?"din ka change —":`<span class="${pnlCls(chg)}">${signed(chg)} (${signed(ds.change_pct)}%) aaj</span>`,
      chg===null?"":chg>=0?"good":"bad") +
    topStat("Aaj ka Range", ds?fmt(ds.low,0)+" – "+fmt(ds.high,0):"—",
      ds?"low – high · open "+fmt(ds.open):"—","gold") +
    topStat("Market Bias", `<span style="color:${biasInfo(m).color}">${biasInfo(m).label}</span>`,
      "score "+signed(m.score)+" / 10 · entry "+fmt(m.entry_zone[0],0)+"–"+fmt(m.entry_zone[1],0),
      biasInfo(m).cls) +
    topStat("Open PnL", `<span class="${pnlCls(totalPnl)}">${signed(totalPnl)} pts</span>`,
      `${p.length} open · ${longs} LONG · ${p.length-longs} SHORT · $${signed(totalPnl)} (0.01 lot)`,
      totalPnl>=0?"good":"bad") +
    topStat("News Bias", newsBias,
      NEWS?"overall impact · News page dekho":"News page kholo",newsCls) +
    topStat("DXY", m.dxy?fmt(m.dxy.value):"—",
      m.dxy?`<span class="${m.dxy.change_pct>=0?"red":"green"}">${signed(m.dxy.change_pct)}%</span> · uper = gold par pressure`:"live data nahi",
      m.dxy?(m.dxy.change_pct>=0?"bad":"good"):"");
  if(seven){
    html +=
    topStat("🧭 Trend State",
      `<span style="color:${biasInfo(m).color}">${biasInfo(m).label}</span>`,
      `Score ${signed(m.score)} / 10 · ATR(15m) ${m.atr15?fmt(m.atr15,1):"—"}`+
      `<button class="ts-link" onclick="setTab(${MARKET_TAB})">→ Market View kholo</button>`,
      "trendstate "+biasInfo(m).cls);
  }
  el.innerHTML = html;
}
function chip(action){ return `<span class="chip ${esc(action)}">${esc(action)}</span>`; }
/* Bias label/rang — Market View badge aur Home Market Bias card dono yahi use karte hain.
   Score hisaab backend ka hai (max +/-10), ye sirf dikhawa hai. */
function biasInfo(m){
  const score = Number(m.score)||0;
  const label = m.bias_label || (score>5?"Strong BUY":score>1?"BUY":score<-5?"Strong SELL":score<-1?"SELL":"NEUTRAL");
  const lean = m.lean!==undefined ? m.lean : (score>0?"BUY":score<0?"SELL":null);
  const color = label.includes("BUY") ? "#3fb950" : label.includes("SELL") ? "#f85149" : "#8b95b5";
  const cls = label.includes("BUY") ? "good" : label.includes("SELL") ? "bad" : "";
  const leanText = label==="NEUTRAL"
    ? (lean ? `Overall bias — lean ${lean} ki taraf hai` : "Overall bias — koi clear lean nahi hai")
    : `Overall bias — ${label} ki taraf hai`;
  const pct = Math.max(0, Math.min(100, (score+10)/20*100));
  return {score, label, lean, color, cls, leanText, pct};
}

function render(){
  if(!D) return;
  if(document.hidden) return;   // peeche wala tab bhaari render na kare
  /* Candles slider drag ho raha ho to is refresh par page dobara mat
     banao - slider toot jayega. Chart taaza data se ban jayega,
     baaki page agle refresh par update ho jayega. */
  if(candlesDragging && (activeTab===HOME_TAB || activeTab===CHART_TAB)){
    drawChart(); return;
  }
  /* Risk Calculator mein type karte waqt refresh aaye to focus/cursor bhi
     wahi rakho, sirf number hi nahi. */
  const ae=document.activeElement;
  const focusId = ae && ae.id && ae.id.startsWith("rc_") ? ae.id : null;
  const selStart = focusId && ae.selectionStart!==undefined ? ae.selectionStart : null;
  const selEnd = focusId && ae.selectionEnd!==undefined ? ae.selectionEnd : null;
  const fns = [vHome,vBoard,vOBChart,vXray,vChart,vMarket,vNews,vIndicators,vSMC,vDemand,vSessions,vPositions,vOrderbook,vAlerts];
  $("#content").innerHTML = fns[activeTab]();
  if(activeTab===HOME_TAB || activeTab===CHART_TAB) drawChart();
  if(activeTab===OB_CHART_TAB) drawOBChart();
  if(activeTab===MARKET_TAB) initCalc();
  if(focusId){
    const el=document.getElementById(focusId);
    if(el){ el.focus(); try{ el.setSelectionRange(selStart,selEnd); }catch(_){} }
  }
}

/* ---------- LIVE BOARD: Live Order Block Board ---------- */
/* XAUUSD ek symbol hai, isliye board timeframe-wise hai (3m–1M).
   Net score −100..+100 backend (order_block/board.py) se aata hai:
   Internal ±30 + Swing ±15 + Supertrend ±25 + EMA ±15 + nearest OB ±15.
   Uper strongest bullish ranked, beech mein neutral/choppy,
   neeche strongest bearish ranked. Har 10 sec refresh. */
function boardRow(r, rank){
  if(r.net===null||r.net===undefined)
    return `<div class="boardrow"><div class="br-rank">${rank}</div>
      <div class="br-tf">${esc(r.display_tf)}</div>
      <div class="br-main"><span class="chip Neutral">Data kam</span>
      <div class="muted">${esc(r.reason)}</div></div></div>`;
  const cls = r.direction==="Bullish"?"green":r.direction==="Bearish"?"red":"grey";
  const pct = Math.max(0, Math.min(100, (r.net+100)/2));
  const c = r.components||{};
  return `<div class="boardrow">
    <div class="br-rank">${rank}</div>
    <div class="br-tf">${esc(r.display_tf)}</div>
    <div class="br-score"><span class="br-strength ${cls}">${r.strength}</span>
      <span class="muted">net ${signed(r.net)}</span>
      <span class="chip ${r.direction}">${r.direction==="Neutral"?"Neutral/Choppy":r.direction}</span></div>
    <div class="br-main">
      <div class="scorebar"><span class="scorezero"></span>
        <span class="scoremarker ${r.direction}" style="left:${pct}%"></span></div>
      <div>${esc(r.reason)}</div>
      <div class="muted">Internal ${signed(c.internal_pts)} · Swing ${signed(c.swing_pts)} ·
        ST ${signed(c.st_pts)} (${c.st_buy} BUY / ${c.st_sell} SELL, ${c.st_available} setting) ·
        EMA ${signed(c.ema_pts)} (${c.ema_up} uper / ${c.ema_down} niche) · OB ${signed(c.ob_pts)}
        ${r.notes&&r.notes.length?" · ⚠ "+esc(r.notes.join(", ")):""}</div>
    </div>
    <div class="br-meta"><b>${fmt(r.price)}</b>
      <div class="muted">last candle<br>${esc(r.last_candle_ist||"—")}</div></div>
  </div>`;
}
function boardSection(title, rows, cls){
  return `<div class="card"><h2 class="${cls}">${title} (${rows.length})</h2>
    ${rows.length?rows.map((r,i)=>boardRow(r,i+1)).join("")
      :'<p class="muted">Abhi is taraf koi timeframe nahi</p>'}</div>`;
}
function setupCard(title, r, cls){
  if(!r) return `<div class="stat"><div class="v grey">—</div><div class="l">${title}: abhi koi nahi</div></div>`;
  return `<div class="stat setupcard"><div class="l">${title}</div>
    <div class="v ${cls}">${esc(r.display_tf)} · strength ${r.strength}</div>
    <div class="muted">net ${signed(r.net)} · ${esc(r.direction)} · price ${fmt(r.price)}</div>
    <div>${esc(r.reason)}</div>
    ${r.notes&&r.notes.length?`<div class="muted">⚠ ${esc(r.notes.join(", "))}</div>`:""}</div>`;
}
function vBoard(){
  const b=D.order_block_board;
  if(!b) return `<div class="card">live data nahi mil raha</div>`;
  return `<div class="card"><h2>🧱 Live Order Block Board — XAUUSD timeframe-wise</h2>
    <p class="muted">Har timeframe ka net score −100 (strong bearish) se +100 (strong bullish):
    ${esc(b.formula)}. Net &gt; +10 Bullish, &lt; −10 Bearish, beech mein Neutral/Choppy.
    Price ${fmt(D.price)} · Updated ${esc(D.updated_ist)} · har 10 sec refresh</p>
    <div class="grid">
      ${setupCard("🏆 Top Bullish Setup", b.top_bullish, "green")}
      ${setupCard("🏆 Top Bearish Setup", b.top_bearish, "red")}
      ${stat(b.counts.Bullish,"Bullish timeframes","green")}
      ${stat(b.counts.Neutral,"Neutral / Choppy","grey")}
      ${stat(b.counts.Bearish,"Bearish timeframes","red")}
    </div></div>
  ${boardSection("🟢 Strongest Bullish", b.bullish, "green")}
  ${boardSection("⚪ Neutral / Choppy", b.neutral, "grey")}
  ${boardSection("🔴 Strongest Bearish", b.bearish, "red")}
  <div class="card"><p class="muted">Score band candle par banta hai; jahan data kam hai
    (jaise 1M par swing/ST-20) wahan saaf note aata hai, number jhootha nahi banta.
    Ye analysis hai, final decision aapka — SL zaroor lagao.</p></div>`;
}

/* ---------- LIVE BOARD: Order Block Chart ---------- */
/* Ye page main Chart page se BILKUL ALAG hai (Anil, 31 Dec 2026:
   "jo main chart h vo alag rkho dono ko same bna rhe ho aap",
   "jo bhi change krna h vo orderblock chart me krna").
   Main Chart TradingView tarz ka hai (Indicator/Strategy select,
   Candles shown slider, crosshair, volume); ye page Indian Market
   Desk ke OB Chart screenshot jaisa hai - keval SMC zones:
   controls panel (symbol fix, timeframe span ke saath, chaar tick),
   chaar bade card, zones wala chart (alag obchart.js), zinda zones
   table aur important levels. Is page ki haalat (obTf/obLayers)
   main chart ki haalat se alag hai, 10-sec refresh par bani rehti
   hai. Data backend ke ob_chart hisse se aata hai
   (order_block/chart_data.py). */
function obTrendCls(bias){ return bias>0?"green":bias<0?"red":"grey"; }
function obZoneDist(z){
  if(z.inside) return `price zone ke andar hai (${signed(z.distance_pct)}% · ${signed(z.distance_pts)} pts beech se)`;
  return `${signed(z.distance_pct)}% (${signed(z.distance_pts)} pts ${z.distance_pts>0?"uper":"niche"})`;
}
function vOBChart(){
  const tfs = Object.keys(D.chart);
  if(!D.chart[obTf] || !D.chart[obTf].ob_chart) obTf = tfs.includes("1h") ? "1h" : tfs[0];
  const c = D.chart[obTf]||{};
  const ob = c.ob_chart;
  if(!ob) return `<div class="card">live data nahi mil raha</div>`;
  const st = ob.structure, pd = ob.premium_discount;
  const lb = ob.last_break, nb = ob.nearest_ob;
  const pdCls = pd.zone==="Premium"?"red":pd.zone==="Discount"?"green":"gold";
  const tick = (key,label)=>`<label class="ob-tick">
      <input type="checkbox" ${obLayers[key]?"checked":""}
        onchange="toggleObLayer('${key}')"> ${label}</label>`;
  const card = (label,big,bigCls,detail,sub)=>`<div class="ob-card">
      <div class="ob-card-label">${label}</div>
      <div class="ob-card-big ${bigCls}">${big}</div>
      <div class="ob-card-detail">${detail}</div>
      ${sub?`<div class="muted">${sub}</div>`:""}</div>`;
  return `<div class="card"><h2>📐 Order Block Chart — SMC Zones</h2>
    <p class="muted">Bullish/Bearish order block zone, FVG, liquidity EQH/EQL
    jahan stop-loss jama hote hain, support/resistance aur BOS/CHoCH —
    hisaab asal band candle se banta hai. Zone bade khariddaar/bikwaal ke
    nishaan wali jagah hai, pakki guarantee nahi. Ye page main Chart page
    se alag hai: yahan keval SMC zones hain.</p>
    <div class="ob-controls">
      <div class="ct-field"><span>Symbol</span>
        <div class="ob-symbol">XAUUSD · Spot Gold</div></div>
      <label class="ct-field"><span>Timeframe</span>
        <select class="ct-select ob-tf-select" aria-label="Order Block Chart timeframe"
          onchange="setObTf(this.value)">
          ${tfs.map(tf=>{ const o=D.chart[tf].ob_chart;
            return `<option value="${tf}" ${tf===obTf?"selected":""}>${o?esc(o.display_tf)+" · "+esc(o.span_label):tf}</option>`; }).join("")}
        </select></label>
      <div class="ct-field"><span>Chart par dikhao</span>
        <div class="ob-ticks">
          ${tick("ob","Order Blocks")}
          ${tick("fvg","FVG")}
          ${tick("liq","Liquidity EQH/EQL")}
          ${tick("sr","Support/Resistance")}
        </div></div>
    </div></div>
  <div class="ob-cards">
    ${card(`STRUCTURE TREND · ${esc(ob.display_tf)}`, st.trend, obTrendCls(st.bias),
      `Price <b>${fmt(D.price)}</b> · aakhri band candle ${esc(ob.last_closed_ist||"—")}`,
      `${esc(st.source)} · Internal ${esc(st.internal)} · Swing ${esc(st.swing)}${ob.swing_data_kam?" · ⚠ swing (50) ke liye data kam hai":""}`)}
    ${card("AAKHRI BOS / CHOCH",
      lb?`${lb.kind} · ${lb.direction}`:"Abhi koi break nahi",
      lb?obTrendCls(lb.bias):"grey",
      lb?`${esc(lb.scope)} structure · ${esc(lb.time)}`:"Is timeframe par abhi BOS/CHoCH nahi bana",
      lb?`Band candle ka close ${fmt(lb.level)}`:"Data aur aane par break yahan dikhega")}
    ${card("PREMIUM / DISCOUNT", pd.zone, pdCls,
      `Dealing range ${fmt(pd.range_low)} – ${fmt(pd.range_high)}`,
      `Price range ke ${fmt(pd.pct,1)}% par hai · beech ka level (Equilibrium) ${fmt(pd.equilibrium)}`)}
    ${card("SABSE PAAS KA ORDER BLOCK",
      nb?nb.label:"Koi zinda OB nahi",
      nb?obTrendCls(nb.bias):"grey",
      nb?`Range ${fmt(nb.bottom)} – ${fmt(nb.top)} · ${esc(nb.kind)}`:"Is timeframe par abhi koi active order block nahi",
      nb?`Doori ${obZoneDist(nb)} · ${esc(nb.status)}`:"")}
  </div>
  <div class="card">
    <div class="ob-chart-head">
      <div><b>XAUUSD · ${esc(ob.display_tf)}</b> · ${ob.candle_count} candles
        (chart mein aakhri ${ob.shown_count})</div>
      <div class="muted">Aakhri close <b>${fmt(ob.last_close)}</b></div>
    </div>
    <canvas id="obcv"></canvas>
    <div class="ob-note">
      <p><b>Data ki seema:</b> ${esc(ob.display_tf)} par kul ${ob.candle_count} candles
      milti hain (${esc(ob.span_label)} ka data${ob.first_candle_ist?", pehli candle "+esc(ob.first_candle_ist):""});
      zone/structure ka hisaab ${ob.closed_count} band candles par hai.
      ${obTf==="1w"||obTf==="1M"?"Ye timeframe daily (1D) bars jodkar banta hai. ":""}
      ${ob.swing_data_kam?"Swing (50) structure ke liye band candles kam hain, isliye internal structure hi bharosemand hai. ":""}
      Is page par EMA/Supertrend/VWAP jaisi cheez nahi hai — wo main Chart
      page par hai, ye page keval SMC zones ke liye hai.</p>
      <p><b>Samjho:</b> Bullish OB = bullish BOS/CHoCH se pehle ki aakhri down
      candle wala zone (demand), Bearish OB iska ulta (supply). FVG = teen
      candle ke beech ka khaali gap jo aksar bharne aata hai. EQH/EQL =
      barabar high/low jahan liquidity (stop-loss) jama hoti hai. Premium
      mein buy mehenga padta hai, discount mein sasta — zone + discount +
      bullish structure teeno milein to setup saaf hota hai.</p>
    </div></div>
  <div class="grid2">
    <div class="card flush"><h2>Zinda zones (toote hue hataye gaye)</h2>
      <div class="tablewrap"><table>
      <tr><th>Zone</th><th>Range</th><th>Price se doori</th><th>Haalat</th></tr>
      ${ob.zones.length?ob.zones.map(z=>`<tr>
        <td class="${obTrendCls(z.bias)}"><b>${esc(z.label)}${z.status==="Tested"?" · Tested":""}</b>
          <br><span class="muted">${esc(z.kind)}</span></td>
        <td>${fmt(z.bottom)} – ${fmt(z.top)}</td>
        <td>${obZoneDist(z)}</td>
        <td>${esc(z.status)}<br><span class="muted">${esc(z.time||"—")}</span></td></tr>`).join("")
        :'<tr><td colspan="4" class="muted">Is timeframe par abhi koi zinda OB/FVG zone nahi</td></tr>'}
      </table></div>
      <p class="muted mt8">Mitigated/toote hue zone is list mein nahi aate.
      Doori zone ke beech se hai.${ob.zones_total>ob.zones.length?
        ` Kul ${ob.zones_total} zinda zone hain, price ke sabse paas ke ${ob.zones.length} dikh rahe hain.`:""}</p></div>
    <div class="card flush"><h2>Important levels — ${esc(ob.display_tf)}</h2>
      <div class="rowline"><span>Resistance (swing high)</span>
        <b class="red">${fmt(ob.levels.resistance.value)}
        <span class="muted">(${signed(ob.levels.resistance.distance_pts)} pts)</span></b></div>
      <div class="rowline"><span>Support (swing low)</span>
        <b class="green">${fmt(ob.levels.support.value)}
        <span class="muted">(${signed(ob.levels.support.distance_pts)} pts)</span></b></div>
      <div class="rowline"><span>EQH liquidity (uper)</span>
        <b>${ob.eqh_above?fmt(ob.eqh_above.value)+` <span class="muted">(${signed(ob.eqh_above.distance_pts)} pts)</span>`:'<span class="muted">uper koi EQH nahi mila</span>'}</b></div>
      <div class="rowline"><span>EQL liquidity (neeche)</span>
        <b>${ob.eql_below?fmt(ob.eql_below.value)+` <span class="muted">(${signed(ob.eql_below.distance_pts)} pts)</span>`:'<span class="muted">neeche koi EQL nahi mila</span>'}</b></div>
      <div class="rowline"><span>Dealing range (pichhli ${pd.range_candles} band candle)</span>
        <b>${fmt(pd.range_low)} – ${fmt(pd.range_high)}</b></div>
      <div class="rowline"><span>Equilibrium (beech ka level)</span>
        <b class="gold">${fmt(pd.equilibrium)}</b></div>
      <h3>Haal ke structure break</h3>
      ${ob.recent_breaks.length?ob.recent_breaks.map(b=>`<div class="rowline">
        <span class="${obTrendCls(b.bias)}"><b>${esc(b.kind)} · ${esc(b.direction)}</b>
        <span class="muted">${esc(b.scope)}</span></span>
        <span><b>${fmt(b.level)}</b> <span class="muted">${esc(b.time)}</span></span></div>`).join("")
        :'<p class="muted">Abhi koi BOS/CHoCH break nahi bana</p>'}
    </div>
  </div>
  <div class="card"><p class="muted">Source: biquote spot XAUUSD candles ·
    Taaza: ${esc(D.updated_ist)} · Zone par entry lene se pehle confirmation
    candle aur SL zone ke doosri taraf rakho — faisla tumhara.</p></div>`;
}

/* ---------- LIVE BOARD: Market X-Ray ---------- */
/* Har timeframe ek dot: x = net score −100..+100,
   y = momentum (pichhli 20 band candles ka price change %).
   Neeche session x-ray: high/low, range, breakout status, live session. */
function vXray(){
  const x=D.market_xray;
  if(!x) return `<div class="card">live data nahi mil raha</div>`;
  const dots=x.dots.filter(d=>d.net!==null&&d.momentum_pct!==null);
  const maxMom=Math.max(0.5,...dots.map(d=>Math.abs(d.momentum_pct)));
  const W=960,H=520,padL=70,padR=30,padT=34,padB=56;
  const X=v=>padL+(v+100)/200*(W-padL-padR);
  const Y=v=>padT+(maxMom-v)/(2*maxMom)*(H-padT-padB);
  const col=d=>d.direction==="Bullish"?"#3fb950":d.direction==="Bearish"?"#f85149":"#8b95b5";
  const gridX=[-100,-50,0,50,100].map(v=>
    `<line x1="${X(v)}" y1="${padT}" x2="${X(v)}" y2="${H-padB}" class="xray-grid${v===0?" zero":""}"/>
     <text x="${X(v)}" y="${H-padB+24}" class="xray-axis" text-anchor="middle">${v>0?"+"+v:v}</text>`).join("");
  const gridY=[-maxMom,0,maxMom].map(v=>
    `<line x1="${padL}" y1="${Y(v)}" x2="${W-padR}" y2="${Y(v)}" class="xray-grid${v===0?" zero":""}"/>
     <text x="${padL-8}" y="${Y(v)+4}" class="xray-axis" text-anchor="end">${signed(v)}%</text>`).join("");
  const dotSvg=dots.map(d=>`
    <circle cx="${X(d.net)}" cy="${Y(d.momentum_pct)}" r="17" fill="${col(d)}" fill-opacity="0.28"
      stroke="${col(d)}" stroke-width="2.5"/>
    <text x="${X(d.net)}" y="${Y(d.momentum_pct)+5}" class="xray-dotlabel"
      text-anchor="middle">${esc(d.display_tf)}</text>
    <title>${esc(d.display_tf)} · net ${signed(d.net)} · momentum ${signed(d.momentum_pct)}%
      (${d.momentum_bars} band candle) · ${esc(d.direction)}</title>`).join("");
  const lead=x.leading, lag=x.lagging;
  return `<div class="card"><h2>🩻 Market X-Ray — XAUUSD timeframe-wise</h2>
    <p class="muted">Har dot ek timeframe hai: left–right net score (−100 bearish .. +100 bullish),
    uper–neeche momentum (pichhli 20 band candles ka price change %; data kam ho to note table mein hai).
    Price ${fmt(D.price)} · Updated ${esc(D.updated_ist)} · har 10 sec refresh</p>
    <div class="grid">
      ${stat(x.counts.Bullish,"Bullish timeframes","green")}
      ${stat(x.counts.Neutral,"Neutral / Choppy","grey")}
      ${stat(x.counts.Bearish,"Bearish timeframes","red")}
      ${stat(lead?esc(lead.display_tf)+" · net "+signed(lead.net):"—","Leading (sabse strong bullish)","green")}
      ${stat(lag?esc(lag.display_tf)+" · net "+signed(lag.net):"—","Lagging (sabse strong bearish)","red")}
    </div>
    <div class="xraywrap"><svg class="xraysvg" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="Market X-Ray scatter: net score vs momentum">
      <rect x="${padL}" y="${padT}" width="${X(0)-padL}" height="${H-padT-padB}" fill="rgba(248,81,73,.05)"/>
      <rect x="${X(0)}" y="${padT}" width="${W-padR-X(0)}" height="${H-padT-padB}" fill="rgba(63,185,80,.05)"/>
      ${gridX}${gridY}
      <text x="${padL+6}" y="${padT-12}" class="xray-axis red">◀ Bearish</text>
      <text x="${W-padR-6}" y="${padT-12}" class="xray-axis green" text-anchor="end">Bullish ▶</text>
      <text x="${(padL+W-padR)/2}" y="${H-8}" class="xray-axis" text-anchor="middle">Net score</text>
      <text x="18" y="${H/2}" class="xray-axis" text-anchor="middle"
        transform="rotate(-90 18 ${H/2})">Momentum % (20 band candle)</text>
      ${dotSvg}
    </svg></div>
    <div class="tablewrap"><table>
    <tr><th>Timeframe</th><th>Net Score</th><th>Momentum %</th><th>Direction</th><th>Note</th></tr>
    ${x.dots.map(d=>`<tr><td><b>${esc(d.display_tf)}</b></td>
      <td>${d.net===null?"—":signed(d.net)}</td>
      <td class="${d.momentum_pct>0?"green":d.momentum_pct<0?"red":"grey"}">${d.momentum_pct===null?"—":signed(d.momentum_pct)+"%"}</td>
      <td><span class="chip ${d.direction==="Data kam"?"Neutral":d.direction}">${d.direction==="Neutral"?"Neutral/Choppy":esc(d.direction)}</span></td>
      <td class="muted">${esc(d.momentum_note||"")}</td></tr>`).join("")}
    </table></div></div>
  <div class="card"><h2>🌍 Session X-Ray</h2>
    <p>${esc(x.flow)}</p>
    <div class="grid2 mt12">${x.sessions.map(s=>`<div class="card flush">
      <h2>${s.live?"🟢":"⚪"} ${esc(s.name)} ${s.live?'<span class="chip buy">LIVE</span>':""}</h2>
      <div class="rowline"><span>Time</span><b>${esc(s.ist_time||"—")}</b></div>
      <div class="rowline"><span>Session High / Low (${esc(s.instance_label||"")})</span><b>${fmt(s.high)} / ${fmt(s.low)}</b></div>
      ${s.instance_note?`<div class="muted">⚠ ${esc(s.instance_note)}</div>`:""}
      <div class="rowline"><span>Range</span><b>${s.range_pts===null?"—":fmt(s.range_pts)+" pts"}</b></div>
      <div class="rowline"><span>First candle breakout levels</span>
        <b><span class="green">${fmt(s.first_high)}</span> / <span class="red">${fmt(s.first_low)}</span></b></div>
      <div class="rowline"><span>Breakout status</span><b>${esc(s.breakout)}</b></div>
      ${s.live?"":`<div class="rowline"><span>Agla start</span><b>${esc(s.next_start_ist||"—")}</b></div>`}
    </div>`).join("")}</div>
    <p class="muted mt10">Breakout status Session strategy ke hisaab se hai (first-candle high/low
    breakout, aaj ke din mein LONG/SHORT liya ya nahi).</p></div>`;
}

/* ---------- Home (Overview) ---------- */
/* Home pehle jaisa hai: uper 6 stat card ki line (renderStats),
   chart baayein aur daayein taraf teen side panel - Trend State,
   Last Signal, Open Positions - unke data aur link ke saath.
   7-card wali line keval Chart page par hai, Home par nahi. */
function homeSidePanels(){
  const m=D.market_view;
  const p=D.open_positions||[];
  const totalPnl=p.reduce((a,x)=>a+x.pnl,0);
  const longs=p.filter(x=>["BUY","LONG"].includes(x.position)).length;
  const lastAlert=(D.alerts&&D.alerts.length)?D.alerts[0]:"Aaj abhi koi alert nahi";
  return `<aside class="home-side">
    <div class="card sidepanel trendstate"><h2>🧭 Trend State</h2>
      <div class="sp-value" style="color:${biasInfo(m).color}">${biasInfo(m).label}</div>
      <div class="sp-detail">Score ${signed(m.score)} / 10 · ATR(15m) ${m.atr15?fmt(m.atr15,1):"—"}</div>
      <button class="ts-link" onclick="setTab(${MARKET_TAB})">→ Market View kholo</button>
    </div>
    <div class="card sidepanel lastsignal"><h2>🔔 Last Signal (Aaj)</h2>
      <div class="sp-signal">${esc(lastAlert)}</div>
      <button class="ts-link" onclick="setTab(${ALERTS_TAB})">→ Saare alerts dekho</button>
    </div>
    <div class="card sidepanel openpositions"><h2>📂 Open Positions</h2>
      <div class="sp-value ${pnlCls(totalPnl)}">${signed(totalPnl)} pts</div>
      <div class="sp-detail">${p.length} open · ${longs} LONG · ${p.length-longs} SHORT · $${signed(totalPnl)} (0.01 lot)</div>
      <button class="ts-link" onclick="setTab(${POSITIONS_TAB})">→ Positions dekho</button>
    </div>
  </aside>`;
}
function vHome(){
  const tfs = Object.keys(D.chart);
  if(!D.chart[chartTf]) chartTf = tfs[0];
  return `<div class="home-layout">
  <div class="card home-chart"><h2>Market abhi — XAUUSD ${chartTf}</h2>
    <p class="muted mb8">Candles Supertrend, VWAP aur EMA ke saath · band candle par signals</p>
    ${chartToolbar(tfs)}
    <canvas id="cv" class="homecv"></canvas>
    <div class="muted">TradingView style chart — crosshair, zoom, drag. Har 10 sec live update. Sirf analysis ke liye, final decision aapka.</div>
  </div>
  ${homeSidePanels()}
  </div>
  <div class="card"><h2>Kahan jana hai</h2>
    <p class="muted mb12">Dashboard ka har page, ek click door</p>
    <div class="navcards">${TABS.map((t,i)=>({t,i})).filter(x=>x.i!==HOME_TAB).map(({t,i})=>`
      <button class="navcard" onclick="setTab(${i})">
        <div class="nc-icon">${t.icon}</div><div class="nc-name">${t.name}</div>
        <div class="nc-desc">${t.desc}</div><div class="nc-open">Open ${t.name} →</div>
      </button>`).join("")}</div></div>`;
}

/* ---------- Chart ---------- */
/* Chart tab aur Home chart dono ka varnan chhota hai (Anil,
   31 Dec 2026: "ye likha uaa aa rha h itna bda", phir "ye kam
   aap home wale chart me bhi kr dena") - baaki page waise hi. */
function vChart(){
  const tfs = Object.keys(D.chart);
  if(!D.chart[chartTf]) chartTf = tfs[0];
  return `<div class="card"><h2>📈 Chart — XAUUSD ${chartTf}</h2>
    ${chartToolbar(tfs)}
    <canvas id="cv"></canvas>
    <div class="muted">TradingView style chart — crosshair, zoom, drag. Har 10 sec live update. Sirf analysis ke liye, final decision aapka.</div>
  </div>`;
}
/* Chart drawing chart.js mein hai (TradingView style) — drawChart() wahi se aata hai. */

/* ---------- Market View + Risk Calculator ---------- */
function vMarket(){
  ensureRiskCalc();
  const m=D.market_view;
  const dxy = m.dxy ? `${fmt(m.dxy.value)} <span class="${m.dxy.change_pct>=0?"red":"green"}">(${signed(m.dxy.change_pct)}%)</span>`
                    : `<span class="muted">live data nahi mil raha</span>`;
  const bi=biasInfo(m);
  const liveSessions=(D.sessions||[]).filter(s=>s.live).map(s=>esc(s.name)).join(", ");
  const newsOverall=NEWS?esc(NEWS.overall):"load ho raha hai";
  return `<div class="card"><h2>🧭 Market View</h2>
    <div class="biashead">
      <div class="biasbadge" style="--c:${bi.color}"><span class="biasdot"></span>${bi.label}</div>
      <div class="biasmid">
        <div class="biaslean">${bi.leanText}</div>
        <div class="muted">Score ${signed(bi.score)} / 10 · Price ${fmt(D.price)} · ATR(15m) ${m.atr15?fmt(m.atr15,1):"—"} pts</div>
      </div>
      <div class="biasprice">${fmt(D.price)}</div>
    </div>
    <div class="biasbar"><span class="biasmarker" style="left:${bi.pct}%"></span></div>
    <div class="biaslabels"><span class="red">● Strong SELL</span><span class="grey">Neutral</span><span class="green">Strong BUY ●</span></div>
    <p class="muted mt8">Abhi live session: ${liveSessions||"koi nahi"}. News overall impact: ${newsOverall}.</p>
    <div class="mt10">${m.reasons.map(r=>`<div class="rowline"><span>${esc(r)}</span></div>`).join("")}</div>
    <div class="grid">
      ${stat(fmt(m.entry_zone[0])+" – "+fmt(m.entry_zone[1]),"Entry zone")}
      ${stat(m.sl?fmt(m.sl):"—","SL","red")}
      ${stat(m.targets[0]?fmt(m.targets[0]):"—","Target 1","green")}
      ${stat(m.targets[1]?fmt(m.targets[1]):"—","Target 2","green")}
      ${stat(m.risk_points?fmt(m.risk_points)+" pts / $"+fmt(m.risk_points):"—","Risk (0.01 lot)")}
      ${stat(dxy,"DXY (uper = gold par pressure)")}
      ${stat(m.us10y?fmt(m.us10y.value)+"%":"—","US 10Y Yield"+(m.us10y?" ("+esc(m.us10y.date)+", "+(m.us10y.change_bps>=0?"+":"")+m.us10y.change_bps+" bps)":""))}
      ${stat(m.rr1?"1 : "+fmt(m.rr1):"—","RR Target 1")}
      ${stat(m.rr2?"1 : "+fmt(m.rr2):"—","RR Target 2")}
      ${m.fibonacci?stat("Fib "+m.fibonacci.nearest.label+" @ "+fmt(m.fibonacci.nearest.value),
        "Sabse paas Fibonacci ("+signed(m.fibonacci.nearest.distance)+" pts)","gold"):""}
      ${m.fibonacci&&m.fibonacci.above?stat("Fib "+m.fibonacci.above.label+" @ "+fmt(m.fibonacci.above.value),
        "Uper wala Fib ("+signed(m.fibonacci.above.distance)+" pts)","red"):""}
      ${m.fibonacci&&m.fibonacci.below?stat("Fib "+m.fibonacci.below.label+" @ "+fmt(m.fibonacci.below.value),
        "Niche wala Fib ("+signed(m.fibonacci.below.distance)+" pts)","green"):""}
    </div>
    ${m.news_warning?`<p class="warn">${esc(m.news_warning)}</p>`:""}
    <p class="muted mt10">Invalidation: ${esc(m.invalidation)}<br>
    Ye analysis hai, final decision aapka. SL zaroor lagao.</p></div>
  <div class="card riskcalc"><h2>🧮 Risk Calculator</h2>
    <p class="rc-note">XAUUSD: 1.00 lot = 100 oz, $1 move = $100. 0.01 lot par $1 move = $1. Entry/SL/target badalte hi hisaab turant update hota hai.</p>
    <div class="rc-top">
      <div class="rc-dir" role="group" aria-label="Direction">
        <button type="button" id="rc_buy" class="rc-pill buy" onclick="setRiskDir('BUY')"><span class="rc-dot"></span>BUY</button>
        <button type="button" id="rc_sell" class="rc-pill sell" onclick="setRiskDir('SELL')"><span class="rc-dot"></span>SELL</button>
      </div>
      <button type="button" class="rc-fill" onclick="fillRiskFromMarket()">↻ Market View se bharo</button>
    </div>
    <div class="rc-grid">
      <div class="rc-field"><label for="rc_entry">Entry price</label>
        <input id="rc_entry" type="number" step="0.01" inputmode="decimal" value="${esc(riskCalc.entry)}"></div>
      <div class="rc-field"><label for="rc_sl">SL price</label>
        <input id="rc_sl" type="number" step="0.01" inputmode="decimal" value="${esc(riskCalc.sl)}"></div>
      <div class="rc-field"><label for="rc_tg">Target price</label>
        <input id="rc_tg" type="number" step="0.01" inputmode="decimal" value="${esc(riskCalc.tg)}"></div>
      <div class="rc-field"><label for="rc_lot">Lot size</label>
        <input id="rc_lot" type="number" step="0.01" min="0" inputmode="decimal" value="${esc(riskCalc.lot)}"></div>
      <div class="rc-field"><label for="rc_acc">Account balance ($)</label>
        <input id="rc_acc" type="number" step="1" min="0" inputmode="decimal" value="${esc(riskCalc.acc)}"></div>
      <div class="rc-field"><label for="rc_pct">Risk % (account ka)</label>
        <input id="rc_pct" type="number" step="0.1" min="0" inputmode="decimal" value="${esc(riskCalc.pct)}"></div>
    </div>
    <div id="rc_out" class="rc-grid rc-out"></div>
    <p id="rc_warn" class="warn" style="display:none"></p></div>`;
}
/* Market View ke current plan se Risk Calculator ke number.
   Bias BUY/SELL ho to wahi direction; NEUTRAL ho to lean ki disha.
   NEUTRAL plan mein SL/target khaali hota hai, isliye tab nearest
   support/resistance (na mile to ATR) se SL/target bharte hain,
   taaki calculator khaali na rahe. */
function riskPlanFromMarket(){
  const m=D.market_view, price=Number(D.price);
  const dir = (m.bias==="BUY"||m.bias==="SELL") ? m.bias : (m.lean||"BUY");
  const atr = Number(m.atr15)||5;
  let sl = m.sl ? Number(m.sl) : null;
  let tg = (m.targets && m.targets[0]) ? Number(m.targets[0]) : null;
  const res=(D.levels&&D.levels.resistance)||[], sup=(D.levels&&D.levels.support)||[];
  if(dir==="BUY"){
    if(sl===null){ const x=sup.find(v=>v.value<price-atr*0.8);
      sl=x?x.value-2:price-atr*1.5; }
    if(tg===null){ const x=res.find(v=>v.value>price+3);
      tg=x?x.value:price+atr*1.5; }
  }else{
    if(sl===null){ const x=res.find(v=>v.value>price+atr*0.8);
      sl=x?x.value+2:price+atr*1.5; }
    if(tg===null){ const x=sup.find(v=>v.value<price-3);
      tg=x?x.value:price-atr*1.5; }
  }
  return {dir:dir, entry:fmt(price), sl:fmt(sl), tg:fmt(tg)};
}
function ensureRiskCalc(){
  if(riskCalc.ready || !D) return;
  Object.assign(riskCalc, riskPlanFromMarket());
  riskCalc.ready=true;
}
function syncRiskDir(){
  const buy=document.getElementById("rc_buy"), sell=document.getElementById("rc_sell");
  if(buy){ buy.classList.toggle("on",riskCalc.dir==="BUY");
           buy.setAttribute("aria-pressed",riskCalc.dir==="BUY"); }
  if(sell){ sell.classList.toggle("on",riskCalc.dir==="SELL");
            sell.setAttribute("aria-pressed",riskCalc.dir==="SELL"); }
}
window.setRiskDir = dir => { riskCalc.dir=dir; syncRiskDir(); updateRiskCalc(); };
window.fillRiskFromMarket = () => {
  if(!D) return;
  /* Lot/account/risk% user ke hi rahenge, sirf plan wale number badlenge. */
  Object.assign(riskCalc, riskPlanFromMarket());
  riskCalc.ready=true;
  render();
};
function rcBox(label,value,cls=""){
  return `<div class="rc-box"><div class="rc-box-label">${label}</div>
    <div class="rc-box-value ${cls}">${value}</div></div>`;
}
function updateRiskCalc(){
  const out=document.getElementById("rc_out");
  if(!out) return;
  const e=parseFloat(riskCalc.entry), sl=parseFloat(riskCalc.sl),
        tg=parseFloat(riskCalc.tg), lot=parseFloat(riskCalc.lot),
        acc=parseFloat(riskCalc.acc), pct=parseFloat(riskCalc.pct);
  const ok=[e,sl,tg].every(Number.isFinite);
  const lotOk=Number.isFinite(lot)&&lot>0;
  const riskPts=ok?Math.abs(e-sl):null;
  const rewPts=ok?Math.abs(tg-e):null;
  /* $ = points x (lot/0.01); 0.01 lot par $1 move = $1. */
  const risk$=ok&&lotOk?riskPts*(lot/0.01):null;
  const rew$=ok&&lotOk?rewPts*(lot/0.01):null;
  const rr=ok&&riskPts>0?rewPts/riskPts:null;
  const budget=Number.isFinite(acc)&&Number.isFinite(pct)?acc*pct/100:null;
  /* Suggested lot 0.01 ke step par neeche ki taraf (floor), taaki
     asal risk budget se uper na jaye: $12 / (4.76x100) = 0.0252 -> 0.02. */
  const sugLot=ok&&riskPts>0&&budget!==null
    ? Math.floor((budget/(riskPts*100))*100)/100 : null;
  const lotLabel=lotOk?fmt(lot):"0.01";
  const budgetLabel=budget===null?"—":"$"+fmt(budget,Number.isInteger(budget)?0:2);
  out.innerHTML=
    rcBox("Risk (points)", riskPts===null?"—":fmt(riskPts), "red")+
    rcBox(`Risk $ (${lotLabel} lot par)`, risk$===null?"—":"$"+fmt(risk$), "red")+
    rcBox("Reward (points)", rewPts===null?"—":fmt(rewPts), "green")+
    rcBox(`Reward $ (${lotLabel} lot par)`, rew$===null?"—":"$"+fmt(rew$), "green")+
    rcBox("RR ratio", rr===null?"—":"1 : "+fmt(rr))+
    rcBox(`Suggested lot (${budgetLabel} risk par)`,
          sugLot===null?"—":fmt(sugLot), "gold");
  const warn=document.getElementById("rc_warn");
  if(warn){
    let msg="";
    if(ok&&riskCalc.dir==="BUY"&&!(sl<e&&tg>e))
      msg="BUY mein SL entry ke niche aur target entry ke uper hona chahiye — number check karo.";
    if(ok&&riskCalc.dir==="SELL"&&!(sl>e&&tg<e))
      msg="SELL mein SL entry ke uper aur target entry ke niche hona chahiye — number check karo.";
    warn.textContent=msg;
    warn.style.display=msg?"block":"none";
  }
}
function initCalc(){
  const map={rc_entry:"entry",rc_sl:"sl",rc_tg:"tg",
             rc_lot:"lot",rc_acc:"acc",rc_pct:"pct"};
  Object.keys(map).forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.addEventListener("input",()=>{
      riskCalc[map[id]]=el.value;   /* state mein rakho: refresh reset nahi karega */
      updateRiskCalc();             /* hisaab turant update */
    });
  });
  syncRiskDir();
  updateRiskCalc();
}

/* ---------- Indicators (card style) ---------- */
function vIndicators(){
  const tfs=Object.keys(D.indicators);
  return `<div class="card"><h2>📊 Indicators</h2>
    <p class="muted">17 indicators × 10 timeframes (3m 5m 15m 30m 45m 1h 4h 1d 1w 1M) — value aur action, har timeframe ke Bullish/Neutral/Bearish counts ke saath. 1w/1M candles daily bars jodkar banti hain; jahan band candles kam hain wahan "Data kam" / approx note aata hai</p></div>
  <div class="grid2">${tfs.map(tf=>{
    const d=D.indicators[tf];
    return `<div class="card flush"><h2>${tf}
      <span class="muted small">🟢 ${d.counts.Bullish} ⚪ ${d.counts.Neutral} 🔴 ${d.counts.Bearish}</span></h2>
      ${d.rows.map(r=>`<div class="rowline"><span>${esc(r.name)}${r.note?` <span class="muted note">(${esc(r.note)})</span>`:""}</span>
        <span><b>${fmt(r.value)}</b> ${chip(r.action)}</span></div>`).join("")}</div>`;
  }).join("")}</div>`;
}

/* ---------- SMC + Levels (table style) ---------- */
function biasWord(b){ return b>0?'<span class="green">Bullish</span>':b<0?'<span class="red">Bearish</span>':'<span class="grey">Neutral</span>'; }
function vSMC(){
  const rows=Object.values(D.smc).map(s=>`<tr><td><b>${s.tf}</b></td>
    <td>${s.internal?esc(s.internal.text)+'<br><span class="muted">'+esc(s.internal.time)+" @ "+fmt(s.internal.level)+"</span>":"—"}</td>
    <td>${s.swing?esc(s.swing.text)+'<br><span class="muted">'+esc(s.swing.time)+" @ "+fmt(s.swing.level)+"</span>":"—"}</td>
    <td>${biasWord(s.internal_bias)} / ${biasWord(s.swing_bias)}${s.note?`<br><span class="muted">${esc(s.note)}</span>`:""}</td>
    <td>${fmt(s.range_low)} – ${fmt(s.range_high)}<br><span class="muted">Eq ${fmt(s.equilibrium)} · price ${D.price>s.equilibrium?"Premium":"Discount"} mein</span></td></tr>`).join("");
  const lvl=(arr,title)=>`<div class="card"><h2>${title}</h2><div class="tablewrap"><table>
    <tr><th>Level</th><th>Price</th><th>Doori</th></tr>
    ${arr.map(x=>`<tr><td>${esc(x.name)}</td><td>${fmt(x.value)}</td>
      <td class="${x.distance>0?"red":"green"}">${signed(x.distance)}</td></tr>`).join("")}</table></div></div>`;
  const piv=D.pivots?`<div class="card"><h2>Pivot Levels (kal ke H/L/C se)</h2><div class="tablewrap"><table>
    <tr><th>System</th><th>R3</th><th>R2</th><th>R1</th><th>Pivot</th><th>S1</th><th>S2</th><th>S3</th></tr>
    ${Object.entries(D.pivots).map(([k,v])=>`<tr><td><b>${k}</b></td><td>${fmt(v.R3)}</td><td>${fmt(v.R2)}</td>
      <td>${fmt(v.R1)}</td><td class="gold"><b>${fmt(v.P)}</b></td><td>${fmt(v.S1)}</td><td>${fmt(v.S2)}</td><td>${fmt(v.S3)}</td></tr>`).join("")}
    </table></div></div>`:"";
  const obTable=(arr,title)=>`<div class="card"><h2>${title}</h2><div class="tablewrap"><table>
    <tr><th>TF</th><th>Kind</th><th>Type</th><th>Zone</th><th>Doori</th><th>Status</th></tr>
    ${arr.length?arr.map(o=>`<tr><td>${o.tf}</td><td>${esc(o.kind||"—")}</td>
      <td>${o.bias>0?'<span class="green">Bullish</span>':'<span class="red">Bearish</span>'}</td>
      <td>${fmt(o.bottom)} – ${fmt(o.top)}${o.time?'<br><span class="muted">'+esc(o.time)+"</span>":""}</td>
      <td>${signed(o.distance)}</td><td>${esc(o.status||"Fresh")}</td></tr>`).join("")
      :'<tr><td colspan="6" class="muted">Koi active zone nahi</td></tr>'}</table></div></div>`;
  const fib=D.fibonacci;
  const fibSec=fib?`<div class="card"><h2>📐 Fibonacci Retracement</h2>
    <p class="muted">Swing high <b>${fmt(fib.swing_high)}</b> (${esc(fib.swing_high_time)}) ·
    Swing low <b>${fmt(fib.swing_low)}</b> (${esc(fib.swing_low_time)}) ·
    Range ${fmt(fib.range)} pts · ${fib.swing_tf} ki pichhli ${fib.lookback_bars} band candles se liya gaya bada swing ·
    ${esc(fib.direction_text)}</p>
    <div class="tablewrap"><table>
    <tr><th>Level</th><th>Price</th><th>Current price se doori</th><th>Note</th></tr>
    ${fib.levels.map(l=>`<tr class="${l.nearest?"fib-nearest":""}">
      <td><span style="color:${l.color}">━</span> <b>${esc(l.label)}</b>${l.ratio===1?' <span class="muted">(swing high)</span>':l.ratio===0?' <span class="muted">(swing low)</span>':""}</td>
      <td><b>${fmt(l.value)}</b></td>
      <td class="${l.distance>0?"red":l.distance<0?"green":"grey"}">${signed(l.distance)} pts ${l.distance>0?"uper":l.distance<0?"niche":""}</td>
      <td>${l.nearest?'<span class="chip buy">sabse paas</span>':""}</td></tr>`).join("")}
    </table></div>
    <p class="muted">Price ${fmt(D.price)} hai · Chart page par Indicator / Strategy select mein Fibonacci tick se ye lines chart par bhi dikhti hain.</p></div>`
    :`<div class="card"><h2>📐 Fibonacci Retracement</h2><p class="muted">live data nahi mil raha</p></div>`;
  const recent=Object.values(D.smc).flatMap(s=>(s.recent||[]).map(r=>({tf:s.tf,...r}))).slice(0,24);
  const eq=Object.values(D.smc).flatMap(s=>(s.eq_levels||[]).map(e=>({tf:s.tf,...e})));
  return `<div class="card"><h2>🧱 SMC Structure</h2><div class="tablewrap"><table>
    <tr><th>TF</th><th>Internal BOS/CHoCH</th><th>Swing BOS/CHoCH</th><th>Bias (Int/Swing)</th><th>Range / Premium-Discount</th></tr>
    ${rows}</table></div>
    <p class="muted">Settings: internal 5, swing 50, internal OB (ATR filter, High/Low mitigation), EQH/EQL 3/0.1</p></div>
    ${fibSec}
    ${lvl(D.levels.resistance,"🔴 Resistance (price ke uper)")}
    ${lvl(D.levels.support,"🟢 Support (price ke niche)")}
    ${piv}
    ${obTable(D.obs.filter(o=>o.kind==="Internal"),"Internal Order Blocks (active)")}
    ${obTable(D.obs.filter(o=>o.kind==="Swing"),"Swing Order Blocks (active)")}
    ${obTable(D.fvgs,"FVG Zones (active)")}
    <div class="card"><h2>EQH / EQL Levels</h2>
    ${eq.length?eq.map(e=>`<div class="rowline"><span>${e.tf} ${esc(e.name)}</span><b>${fmt(e.value)}</b></div>`).join(""):'<p class="muted">Abhi koi EQH/EQL nahi</p>'}</div>
    <div class="card"><h2>Recent SMC Events</h2>
    ${recent.length?recent.map(r=>`<div class="rowline"><span>${r.tf} ${esc(r.text)}</span><span class="muted">${esc(r.time)}</span></div>`).join(""):'<p class="muted">—</p>'}</div>`;
}

/* ---------- Demand / Supply (card) ---------- */
function vDemand(){
  const sec=(p,title)=>{
    if(!p) return `<div class="card"><h2>${title}</h2><p class="muted">live data nahi mil raha</p></div>`;
    const demand=p.zones.filter(z=>z.to<=D.price), supply=p.zones.filter(z=>z.from>=D.price);
    const list=arr=>arr.length?arr.map(z=>`<div class="rowline">
      <span>${fmt(z.from,0)} – ${fmt(z.to,0)}</span><b>${fmt(z.share,1)}%</b></div>`).join("")
      :'<div class="muted">—</div>';
    return `<div class="card"><h2>${title}</h2>
      <div class="grid">${stat(fmt(p.poc.from,0)+" – "+fmt(p.poc.to,0),"POC (sabse zyada volume)","gold")}
      ${stat(fmt(p.poc.share,1)+"%","POC volume share")}</div>
      <h3 class="green">Demand zones (price ke niche)</h3>${list(demand)}
      <h3 class="red">Supply zones (price ke uper)</h3>${list(supply)}</div>`;
  };
  return sec(D.demand_supply.intraday,"🧲 Demand/Supply — Aaj (intraday)")+
    sec(D.demand_supply.month,"🧲 Demand/Supply — Pichhle ~30 din")+
    `<div class="card"><p class="muted">Ye tick-volume profile ka estimate hai, exact pending orders nahi —
     spot gold mein central order book nahi hota.</p></div>`;
}

/* ---------- Sessions (card) ---------- */
function vSessions(){
  return `<div class="card"><h2>🌍 Sessions</h2>
    <p class="muted">Tokyo, London, New York, Sydney — live status, session high/low, first-candle breakout levels aur agle session ka countdown</p></div>
  <div class="grid2">${D.sessions.map(s=>`<div class="card flush">
    <h2>${s.live?"🟢":"⚪"} ${esc(s.name)} Session ${s.live?'<span class="chip buy">LIVE</span>':""}</h2>
    <div class="rowline"><span>Time</span><b>${esc(s.ist_time)}</b></div>
    <div class="rowline"><span>Session High / Low</span><b>${fmt(s.high)} / ${fmt(s.low)}</b></div>
    ${(s.breakout||[]).map(b=>`<div class="rowline"><span>First candle ${b.tf} (breakout levels)</span>
      <b><span class="green">${fmt(b.first_high)}</span> / <span class="red">${fmt(b.first_low)}</span></b></div>
      <div class="rowline"><span>${b.tf} LONG / SHORT liya?</span><b>${b.long_taken?"LONG ✓":"LONG —"} · ${b.short_taken?"SHORT ✓":"SHORT —"}</b></div>`).join("")}
    ${s.live?"":`<div class="rowline"><span>Agla start</span><b>${esc(s.next_start_ist)} (${s.starts_in_min} min mein)</b></div>`}
    </div>`).join("")}</div>`;
}

/* ---------- News (card) ---------- */
function vNews(){
  if(!NEWS) return `<div class="card">News load ho rahi hai… thoda wait karo.
    <div class="mt10"><span class="toggle"><button onclick="retryNews()">↻ News Retry</button></span></div></div>`;
  const impCls={"Strong Bullish":"Bullish","Bullish":"Bullish","Neutral":"Neutral","Bearish":"Bearish","Strong Bearish":"Bearish"};
  const dot={"Strong Bullish":"🟢🟢","Bullish":"🟢","Neutral":"⚪","Bearish":"🔴","Strong Bearish":"🔴🔴"};
  return `<div class="card"><h2>📰 News — Overall Impact:
      <span class="chip ${impCls[NEWS.overall]}">${dot[NEWS.overall]} ${esc(NEWS.overall)}</span></h2>
    ${NEWS.overall_summary?`<p>${esc(NEWS.overall_summary)}</p>`:""}
    <p class="muted">${NEWS.sources_ok}/${NEWS.sources_total} sources se data aaya · Updated ${esc(NEWS.updated_ist)} · har 60 sec refresh
    <span class="toggle"><button onclick="retryNews()">↻ News Retry</button></span></p></div>
  <div class="card"><h2>📅 ForexFactory USD Calendar (Red-Folder + khaas events)</h2>
    ${NEWS.calendar_note?`<p class="muted">${esc(NEWS.calendar_note)}</p>`:""}
    ${NEWS.calendar.length?NEWS.calendar.map(e=>`<div class="rowline">
      <span><b>${esc(e.title)}</b> <span class="chip ${e.impact==="High"?"Bearish":"Neutral"}">${e.impact==="High"?"🔴 Red-Folder":esc(e.impact||"-")+" impact"}</span><br><span class="muted">${esc(e.time_ist)}</span></span>
      <span>Forecast ${esc(e.forecast)} · Previous ${esc(e.previous)}</span></div>`).join("")
      :'<p class="muted">Agle 3-4 din mein koi khaas USD event nahi hai.</p>'}</div>
  <div class="card"><h2>Gold Headlines</h2>
    ${NEWS.headlines.length?NEWS.headlines.map(h=>`<div class="newsitem">
      <span class="chip ${impCls[h.impact]}">${dot[h.impact]} ${esc(h.impact)}</span>
      ${h.link?`<a href="${esc(h.link)}" target="_blank" rel="noopener">${esc(h.title)}</a>`:esc(h.title)}
      ${h.summary?`<div>${esc(h.summary)}</div>`:""}
      <div class="muted">${esc(h.source)} · ${esc(h.time_ist)}</div></div>`).join("")
      :'<p class="muted">live data nahi mil raha</p>'}</div>`;
}

/* ---------- Open Positions (table) ---------- */
function vPositions(){
  const p=D.open_positions;
  const longs=p.filter(x=>["BUY","LONG"].includes(x.position)).length;
  const total=p.reduce((a,x)=>a+x.pnl,0);
  return `<div class="card"><h2>📂 Open Positions</h2>
    <div class="grid">${stat(p.length,"Total open")}${stat(longs,"LONG / BUY","green")}
    ${stat(p.length-longs,"SHORT / SELL","red")}
    ${stat(signed(total)+" pts","Total PnL",pnlCls(total))}
    ${stat("$"+signed(total),"Total PnL (0.01 lot)",pnlCls(total))}</div>
    <div class="tablewrap mt12"><table>
    <tr><th>Strategy</th><th>Timeframe</th><th>Position</th><th>Entry</th><th>SL</th><th>PnL (points)</th></tr>
    ${["Supertrend","Session","VWAP"].flatMap(g=>{
       const grp=p.filter(x=>g==="Supertrend"?x.strategy.startsWith("ST "):g==="Session"?x.strategy.includes("Session"):x.strategy==="VWAP");
       if(!grp.length) return [];
       const gt=grp.reduce((a2,x)=>a2+x.pnl,0);
       return [`<tr class="grouprow"><td colspan="6"><b>${g}</b> · ${grp.length} open · PnL <span class="${pnlCls(gt)}">${signed(gt)} pts / $${signed(gt)}</span></td></tr>`,
               ...grp.map(x=>`<tr><td>${esc(x.strategy)}</td><td>${x.tf}</td>`+
      `<td class="${["BUY","LONG"].includes(x.position)?"green":"red"}"><b>${x.position}</b></td>`+
      `<td>${fmt(x.entry)}<br><span class="muted">${esc(x.entry_time)}</span></td>`+
      `<td>${fmt(x.sl)}</td><td class="${pnlCls(x.pnl)}"><b>${signed(x.pnl)}</b></td></tr>`)];}).join("")}
    </table></div>
    <p class="muted">Strategy signal positions hain, MT5 ki real positions nahi.</p></div>`;
}

/* ---------- Orderbook (table, current date only) ---------- */
function vOrderbook(){
  const o=D.orderbook;
  return `<div class="card"><h2>📒 Orderbook — ${esc(o.date)} (aaj hi)</h2>
    <div class="grid">${stat(o.total,"Closed trades")}${stat(o.wins+" / "+o.losses,"Win / Loss")}
    ${stat(o.win_rate+"%","Win rate")}
    ${stat(signed(o.total_pnl)+" pts","Total PnL",pnlCls(o.total_pnl))}
    ${stat("$"+signed(o.total_pnl),"Total PnL (0.01 lot)",pnlCls(o.total_pnl))}
    ${stat(o.best!==null?signed(o.best):"—","Best trade","green")}
    ${stat(o.worst!==null?signed(o.worst):"—","Worst trade","red")}
    ${stat(o.open_today,"Aaj khuli, abhi open")}</div>
    <h3>Strategy-wise</h3>
    ${Object.entries(o.by_strategy).map(([k,g])=>`<div class="rowline"><span>${esc(k)}</span>
      <b>${g.count} trades · <span class="${pnlCls(g.pnl)}">${signed(g.pnl)} pts</span></b></div>`).join("")||'<p class="muted">—</p>'}
    <div class="tablewrap mt12"><table>
    <tr><th>Strategy</th><th>TF</th><th>Position</th><th>Entry</th><th>Exit</th><th>PnL</th></tr>
    ${o.trades.length?o.trades.map(t=>`<tr><td>${esc(t.strategy)}</td><td>${t.tf}</td>
      <td class="${["BUY","LONG"].includes(t.position)?"green":"red"}"><b>${t.position}</b></td>
      <td>${fmt(t.entry)}<br><span class="muted">${esc(t.entry_time)}</span></td>
      <td>${fmt(t.exit)}<br><span class="muted">${esc(t.exit_time)} · ${esc(t.reason)}</span></td>
      <td class="${pnlCls(t.pnl)}"><b>${signed(t.pnl)}</b></td></tr>`).join("")
      :'<tr><td colspan="6" class="muted">Aaj abhi koi trade close nahi hui</td></tr>'}
    </table></div>
    <p class="muted">Keval current date ki trades — entry aur exit dono aaj ki. Strategy signal trades hain, MT5 ki real trades nahi.</p></div>`;
}

/* ---------- Alerts (ENTRY/EXIT only) ---------- */
let alertFilter="All";
window.setAlertFilter=f=>{alertFilter=f;render();};
function vAlerts(){
  const groups=["All","Supertrend","Session","VWAP"];
  const match=line=>alertFilter==="All"||
    (alertFilter==="Supertrend"&&line.includes("| ST ("))||
    (alertFilter==="Session"&&line.includes("Session"))||
    (alertFilter==="VWAP"&&line.includes("| VWAP |"));
  const lines=D.alerts.filter(match);
  return `<div class="card"><h2>🔔 Alerts — ${esc(D.alerts_date)} (aaj hi)</h2>
    <div>${groups.map(g=>`<span class="toggle"><button class="${alertFilter===g?"on":""}"
      onclick="setAlertFilter('${g}')">${g}</button></span>`).join("")}</div>
    <div class="mt8">
    ${lines.length?lines.map(l=>{
      const m=l.match(/PnL ([+-][0-9.]+)/);
      const cls=m?pnlCls(parseFloat(m[1])):"";
      return `<div class="alertline ${l.includes(" EXIT ")?cls:""}">${esc(l)}</div>`;
    }).join(""):'<p class="muted">Aaj abhi koi alert nahi</p>'}
    </div>
    <p class="muted">Keval ENTRY aur EXIT alerts, current date ke.</p></div>`;
}

try{ const c=localStorage.getItem("xauusd-news-cache"); if(c) NEWS=JSON.parse(c); }catch(_){}
let resizeT=null;
window.addEventListener("resize",()=>{ clearTimeout(resizeT);
  resizeT=setTimeout(()=>{ if(!D) return;
    if(activeTab===HOME_TAB||activeTab===CHART_TAB) drawChart();
    if(activeTab===OB_CHART_TAB) drawOBChart(); },150); });
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden && D){ renderStats(); render(); } });
renderTabs();
loadDashboard();
setTimeout(()=>loadNews(), 4000);  // news peeche background mein, cached pehle dikhta hai
dashTimer = setInterval(()=>loadDashboard(false),10000);
newsTimer = setInterval(()=>loadNews(false),60000);
