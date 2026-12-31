"use strict";
const TABS = [
  {g:"Overview", icon:"🏠", name:"Home", desc:"Poora market ek nazar mein — price, bias, chart aur saare pages"},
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
  {g:"Trading", icon:"⏪", name:"Backtest", desc:"Purani candle par strategy parakho — win rate, PnL, drawdown, equity curve"},
];
const NEWS_TAB = 3, CHART_TAB = 1, MARKET_TAB = 2;
let activeTab = 0, D = null, NEWS = null, chartTf = "15m";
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
  </div>${chart.note?`<div class="muted chartnote">${esc(chart.note)}</div>`:""}`;
}
let dashTimer=null, newsTimer=null, dashAbort=null, newsAbort=null, lastOkAt=0;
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
window.setTab = i => { activeTab=i; renderTabs(); render(); };
window.setTf = tf => { chartTf=tf; render(); };
window.toggleOv = k => { overlays[k]=!overlays[k]; render(); };

async function loadDashboard(force=false){
  if(dashAbort) dashAbort.abort();
  const ctl = new AbortController(); dashAbort = ctl;
  try{
    const r = await fetch("/api/dashboard"+(force?"?force=1":""), {signal:ctl.signal});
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
  }
}
async function loadNews(force=false){
  if(newsAbort) newsAbort.abort();
  const ctl = new AbortController(); newsAbort = ctl;
  try{
    const r = await fetch("/api/news"+(force?"?force=1":""), {signal:ctl.signal});
    const j = await r.json();
    if(!j.error){ NEWS=j; try{localStorage.setItem("xauusd-news-cache", JSON.stringify(j));}catch(_){}
      if(activeTab===NEWS_TAB || activeTab===0 || activeTab===MARKET_TAB) render(); }
  }catch(e){ if(e.name!=="AbortError" && activeTab===NEWS_TAB) render(); }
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
/* ---------- Uper wale stat cards (hero ke neeche) ---------- */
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
  el.innerHTML =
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
      NEWS?"overall impact · News page dekho":"News page kholo","") +
    topStat("DXY", m.dxy?fmt(m.dxy.value):"—",
      m.dxy?`<span class="${m.dxy.change_pct>=0?"red":"green"}">${signed(m.dxy.change_pct)}%</span> · uper = gold par pressure`:"live data nahi",
      m.dxy?(m.dxy.change_pct>=0?"bad":"good"):"");
}
/* ---------- Chart/Home ke right side panels ---------- */
function sidePanels(){
  const m=D.market_view, p=D.open_positions||[];
  const totalPnl=p.reduce((a,x)=>a+x.pnl,0);
  const longs=p.filter(x=>["BUY","LONG"].includes(x.position)).length;
  const lastAlert=(D.alerts&&D.alerts.length)?D.alerts[0]:"Aaj abhi koi alert nahi";
  return `<div class="sidepanel"><div class="sp-label">🧭 TREND STATE</div>
      <div class="sp-big" style="color:${biasInfo(m).color}">${biasInfo(m).label} <span class="muted">score ${signed(m.score)} / 10</span></div>
      <div class="muted">${esc((m.reasons&&m.reasons[0])||"")}</div></div>
    <div class="sidepanel"><div class="sp-label">🔔 LAST SIGNAL</div>
      <div class="alertline flush">${esc(lastAlert)}</div></div>
    <div class="sidepanel"><div class="sp-label">📂 OPEN POSITIONS</div>
      <div class="sp-big">${p.length} <span class="muted">${longs} LONG · ${p.length-longs} SHORT</span></div>
      <div class="${pnlCls(totalPnl)}"><b>PnL ${signed(totalPnl)} pts / $${signed(totalPnl)}</b> <span class="muted">(0.01 lot)</span></div></div>`;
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
  /* Candles slider drag ho raha ho to is refresh par page dobara mat
     banao - slider toot jayega. Chart taaza data se ban jayega,
     baaki page agle refresh par update ho jayega. */
  if(candlesDragging && (activeTab===0 || activeTab===CHART_TAB)){
    drawChart(); return;
  }
  /* Risk Calculator mein type karte waqt refresh aaye to focus/cursor bhi
     wahi rakho, sirf number hi nahi. */
  const ae=document.activeElement;
  const focusId = ae && ae.id && ae.id.startsWith("rc_") ? ae.id : null;
  const selStart = focusId && ae.selectionStart!==undefined ? ae.selectionStart : null;
  const selEnd = focusId && ae.selectionEnd!==undefined ? ae.selectionEnd : null;
  const fns = [vHome,vChart,vMarket,vNews,vIndicators,vSMC,vDemand,vSessions,vPositions,vOrderbook,vAlerts,vBacktest];
  $("#content").innerHTML = fns[activeTab]();
  if(activeTab===0 || activeTab===CHART_TAB) drawChart();
  if(activeTab===MARKET_TAB) initCalc();
  if(focusId){
    const el=document.getElementById(focusId);
    if(el){ el.focus(); try{ el.setSelectionRange(selStart,selEnd); }catch(_){} }
  }
}

/* ---------- Home (Overview) ---------- */
function vHome(){
  const tfs = Object.keys(D.chart);
  if(!D.chart[chartTf]) chartTf = tfs[0];
  return `<div class="card"><h2>Market abhi — XAUUSD ${chartTf}</h2>
    <p class="muted mb8">Candles Supertrend, VWAP aur EMA ke saath · band candle par signals</p>
    <div class="chartlayout">
      <div class="chartmain">
        ${chartToolbar(tfs)}
        <canvas id="cv" class="homecv"></canvas>
        <div class="muted">Price ${fmt(D.price)} · drag = pan, wheel/pinch = zoom, double-click = reset · pura chart Chart page par</div>
      </div>
      <div class="chartside">${sidePanels()}</div>
    </div></div>
  <div class="card"><h2>Kahan jana hai</h2>
    <p class="muted mb12">Dashboard ka har page, ek click door</p>
    <div class="navcards">${TABS.slice(1).map((t,i)=>`
      <button class="navcard" onclick="setTab(${i+1})">
        <div class="nc-icon">${t.icon}</div><div class="nc-name">${t.name}</div>
        <div class="nc-desc">${t.desc}</div><div class="nc-open">Open ${t.name} →</div>
      </button>`).join("")}</div></div>`;
}

/* ---------- Chart ---------- */
function vChart(){
  const tfs = Object.keys(D.chart);
  if(!D.chart[chartTf]) chartTf = tfs[0];
  return `<div class="card"><h2>📈 Chart — XAUUSD ${chartTf}</h2>
    <div class="chartlayout">
      <div class="chartmain">
        ${chartToolbar(tfs)}
        <canvas id="cv"></canvas>
        <div class="muted">Price ${fmt(D.price)} · band candle par signals, aakhri candle chal rahi hai · drag = pan, wheel/pinch = zoom, double-click = reset · VWAP tick-volume, UTC din anchor</div>
      </div>
      <div class="chartside">${sidePanels()}</div>
    </div></div>`;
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
  <div class="card"><h2>📅 ForexFactory USD Red-Folder Calendar</h2>
    ${NEWS.calendar.length?NEWS.calendar.map(e=>`<div class="rowline">
      <span><b>${esc(e.title)}</b><br><span class="muted">${esc(e.time_ist)}</span></span>
      <span>Forecast ${esc(e.forecast)} · Previous ${esc(e.previous)}</span></div>`).join("")
      :'<p class="muted">Agle 3-4 din mein koi USD red-folder event nahi hai.</p>'}</div>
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

/* ---------- Backtest (purani candle par strategy parakhna) ---------- */
/* Chunav global state mein hai, 10-sec refresh par reset nahi hota.
   Trades backend se aate hain (wahi live wale niyam, band candle par);
   yahan strategy/timeframe/samay ke hisaab se hisaab banta hai.
   Keval band (closed) trades gine jate hain, khuli position nahi. */
const btState = {strategy:"ALL", tf:"15m", period:"all"};
const BT_STRATEGIES = [
  {k:"ALL", label:"Sab ek saath"},
  {k:"ST (20, 2)", label:"ST (20, 2)"},
  {k:"ST (10, 1)", label:"ST (10, 1)"},
  {k:"ST (10, 2)", label:"ST (10, 2)"},
  {k:"ST (20, 3)", label:"ST (20, 3)"},
  {k:"Session", label:"Session"},
  {k:"VWAP", label:"VWAP"},
];
const BT_TFS = ["3m","5m","15m","30m","45m","1h","4h","1d","1w","1M"];
const BT_PERIODS = [
  {k:"1", label:"Pichhla 1 din"},
  {k:"7", label:"Pichhle 7 din"},
  {k:"30", label:"Pichhle 30 din"},
  {k:"all", label:"Jitna data hai"},
];
function btAllowedTfs(strategy){
  if(strategy==="VWAP") return BT_TFS.slice(0,5);       /* 3m-45m */
  if(strategy==="Session") return BT_TFS.slice(0,3);    /* 3m/5m/15m */
  return BT_TFS;
}
window.setBt = (field,value) => { btState[field]=value; render(); };
function btStats(trades){
  const pnls = trades.map(t=>t.pnl);
  const wins = pnls.filter(p=>p>0), losses = pnls.filter(p=>p<=0);
  const total = pnls.reduce((a,p)=>a+p,0);
  const grossWin = wins.reduce((a,p)=>a+p,0);
  const grossLoss = Math.abs(losses.reduce((a,p)=>a+p,0));
  let equity=0, peak=0, maxDd=0, runLoss=0, maxRunLoss=0;
  const curve=[0];
  pnls.forEach(p=>{
    equity+=p; curve.push(equity);
    if(equity>peak) peak=equity;
    if(peak-equity>maxDd) maxDd=peak-equity;
    runLoss = p<=0 ? runLoss+1 : 0;
    if(runLoss>maxRunLoss) maxRunLoss=runLoss;
  });
  return {total:trades.length, wins:wins.length, losses:losses.length,
    winRate: trades.length?Math.round(100*wins.length/trades.length):0,
    pnl:total, best:pnls.length?Math.max(...pnls):null,
    worst:pnls.length?Math.min(...pnls):null,
    avgWin:wins.length?grossWin/wins.length:null,
    avgLoss:losses.length?-grossLoss/losses.length:null,
    profitFactor: grossLoss>0?grossWin/grossLoss:(grossWin>0?Infinity:null),
    maxDd:maxDd, maxRunLoss:maxRunLoss, curve:curve};
}
function btEquitySvg(curve){
  if(curve.length<2) return '<p class="muted">Equity curve ke liye kam se kam ek band trade chahiye.</p>';
  const W=900,H=240,PAD=34;
  const min=Math.min(0,...curve), max=Math.max(0,...curve);
  const span=(max-min)||1;
  const x=i=>PAD+(W-2*PAD)*i/(curve.length-1);
  const y=v=>H-PAD-(H-2*PAD)*(v-min)/span;
  const pts=curve.map((v,i)=>x(i).toFixed(1)+","+y(v).toFixed(1)).join(" ");
  const last=curve[curve.length-1];
  const col=last>=0?"#3fb950":"#f85149";
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img" aria-label="Equity curve">
    <line x1="${PAD}" y1="${y(0)}" x2="${W-PAD}" y2="${y(0)}" stroke="#8b95b5" stroke-dasharray="4 4"/>
    <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.5"/>
    <text x="${PAD}" y="18" fill="#8b95b5" font-size="13">Sabse uper ${signed(max)} pts</text>
    <text x="${PAD}" y="${H-8}" fill="#8b95b5" font-size="13">Sabse niche ${signed(min)} pts</text>
    <text x="${W-PAD}" y="18" fill="${col}" font-size="14" text-anchor="end">Aakhir mein ${signed(last)} pts / $${signed(last)}</text>
  </svg>`;
}
function vBacktest(){
  const bt=D.backtest||{combos:{},meta:{}};
  const allowed=btAllowedTfs(btState.strategy);
  if(!allowed.includes(btState.tf)) btState.tf=allowed[allowed.length-1];
  const all=(bt.combos[btState.strategy+"|"+btState.tf]||[]);
  const days=btState.period==="all"?null:Number(btState.period);
  const cutoff=days===null?null:Date.now()/1000-days*86400;
  const trades=cutoff===null?all:all.filter(t=>t.exit_epoch>=cutoff);
  const s=btStats(trades);
  const meta=bt.meta[btState.tf];
  const sel=(field,opts)=>`<select class="ct-select" aria-label="${field}"
      onchange="setBt('${field}',this.value)">
      ${opts.map(o=>`<option value="${o.k}" ${btState[field]===o.k?"selected":""}>${o.label}</option>`).join("")}
    </select>`;
  const shown=trades.slice(-200).slice().reverse();
  return `<div class="card"><h2>⏪ Backtest — purani candle par strategy parakho</h2>
    <div class="charttoolbar">
      <label class="ct-field"><span>Strategy</span>${sel("strategy",BT_STRATEGIES)}</label>
      <label class="ct-field"><span>Timeframe</span>${sel("tf",allowed.map(tf=>({k:tf,label:tf})))}</label>
      <label class="ct-field"><span>Samay</span>${sel("period",BT_PERIODS)}</label>
    </div>
    <p class="muted">${btState.strategy==="ALL"?"Sab ek saath = is timeframe ki saari strategy (Supertrend chaaro"+(btState.tf==="3m"||btState.tf==="5m"||btState.tf==="15m"?", Session":"")+(["3m","5m","15m","30m","45m"].includes(btState.tf)?", VWAP":"")+") ek saath.":""}
    Keval band (closed) trades gine gaye hain, khuli position nahi. Samay exit ke samay se gina hai.</p>
    <div class="grid">${stat(s.total,"Kul trades")}
    ${stat(s.wins+" / "+s.losses,"Win / Loss")}
    ${stat(s.winRate+"%","Win rate")}
    ${stat(signed(s.pnl)+" pts","Kul PnL",pnlCls(s.pnl))}
    ${stat("$"+signed(s.pnl),"Kul PnL (0.01 lot)",pnlCls(s.pnl))}
    ${stat(s.best!==null?signed(s.best):"—","Sabse badi jeet","green")}
    ${stat(s.worst!==null?signed(s.worst):"—","Sabse badi haar","red")}
    ${stat(s.profitFactor===null?"—":s.profitFactor===Infinity?"∞ (haar nahi)":fmt(s.profitFactor),"Profit factor")}
    ${stat("-"+fmt(s.maxDd)+" pts","Sabse bura drawdown","red")}
    ${stat(s.avgWin!==null?signed(s.avgWin):"—","Ausat jeet","green")}
    ${stat(s.avgLoss!==null?signed(s.avgLoss):"—","Ausat haar","red")}
    ${stat(s.maxRunLoss,"Lagatar sabse zyada haar")}</div>
    <h3>Equity curve (kul PnL, points)</h3>
    ${btEquitySvg(s.curve)}
    <p class="warn">Dhyaan do: dashboard ke paas purana data seemit hai${meta?` — ${btState.tf} par keval ${meta.candles} band candle hain (${esc(meta.from_ist)} se ${esc(meta.to_ist)} tak)`:""}.
    Isliye ye backtest chhota hai; chhote timeframe par keval kuch ghante/din ka data hai.
    Spread aur slippage is hisaab mein nahi gina gaya, isliye asal nateeja isse thoda kam hoga.
    5 saal wala bada backtest Dukascopy data se alag chal raha hai, uski report alag se milegi.
    Backtest bhavishya ki guarantee nahi hai.</p></div>
  <div class="card"><h2>Trade list (${trades.length} trades${trades.length>200?", keval aakhri 200 dikh rahe hain, hisaab sab par hai":""})</h2>
    <div class="tablewrap"><table>
    <tr><th>Strategy</th><th>TF</th><th>Position</th><th>Entry</th><th>Exit</th><th>PnL</th></tr>
    ${shown.length?shown.map(t=>`<tr><td>${esc(t.strategy)}</td><td>${t.tf}</td>
      <td class="${["BUY","LONG"].includes(t.position)?"green":"red"}"><b>${t.position}</b></td>
      <td>${fmt(t.entry)}<br><span class="muted">${esc(t.entry_time)}</span></td>
      <td>${fmt(t.exit)}<br><span class="muted">${esc(t.exit_time)} · ${esc(t.reason)}</span></td>
      <td class="${pnlCls(t.pnl)}"><b>${signed(t.pnl)}</b></td></tr>`).join("")
      :'<tr><td colspan="6" class="muted">Is chunav mein koi band trade nahi hai — samay badha kar ya dusra timeframe chun kar dekho</td></tr>'}
    </table></div>
    <p class="muted">Strategy signal trades hain, MT5 ki real trades nahi.</p></div>`;
}

try{ const c=localStorage.getItem("xauusd-news-cache"); if(c) NEWS=JSON.parse(c); }catch(_){}
let resizeT=null;
window.addEventListener("resize",()=>{ clearTimeout(resizeT);
  resizeT=setTimeout(()=>{ if((activeTab===0||activeTab===CHART_TAB) && D) drawChart(); },150); });
renderTabs();
loadDashboard();
loadNews();  // news background preload, cached pehle dikhta hai
dashTimer = setInterval(()=>loadDashboard(false),10000);
newsTimer = setInterval(()=>loadNews(false),60000);
