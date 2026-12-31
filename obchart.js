"use strict";
/* obchart.js — Order Block Chart page ka ALAG chart (31 Dec 2026).
   Anil: "jo main chart h vo alag rkho dono ko same bna rhe ho aap"
   - isliye ye page main Chart page (chart.js, TradingView style:
   Indicator/Strategy select, Candles shown slider, crosshair,
   OHLC legend, volume pane) se bilkul alag banta hai. Yahan keval
   SMC zones hain: Order Blocks, FVG, EQH/EQL liquidity,
   support/resistance, BOS/CHoCH label aur premium/discount.
   chart.js ko is page ke liye chheda nahi gaya hai, taaki main
   Chart page par koi asar na pade. Haalat (timeframe + chaar tick)
   app.js ke obTf / obLayers global state mein hai, 10-sec refresh
   par reset nahi hoti. Data backend ke ob_chart hisse se aata hai
   (order_block/chart_data.py). */

const OB_FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const OB_COL = {bg:"#0b1024", grid:"rgba(139,149,181,.14)",
                axis:"#8b95b5", text:"#e8ecf6",
                up:"#3fb950", down:"#f85149", gold:"#f0b90b",
                eqh:"#39c5cf", eql:"#f0883e"};

/* Neeche ke samay label (IST) - timeframe ke hisaab se */
const OB_IST_FMT = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",
  day:"2-digit",month:"short",year:"2-digit",hour:"2-digit",
  minute:"2-digit",hour12:false});
function obTimeLabel(epoch, tf){
  const p = OB_IST_FMT.formatToParts(new Date(epoch*1000));
  const o={}; p.forEach(x=>{o[x.type]=x.value;});
  if(tf==="1M") return o.month+" '"+o.year;
  if(tf==="1w"||tf==="1d") return o.day+" "+o.month;
  if(tf==="4h"||tf==="1h") return o.day+" "+o.month+" "+o.hour+":"+o.minute;
  return o.hour+":"+o.minute;
}
/* Price scale ke liye saaf tick step (1/2/5 × 10^n) */
function obNiceStep(range, target){
  const raw = range/Math.max(1,target);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw/mag;
  return (norm<1.5?1:norm<3.5?2:norm<7.5?5:10)*mag;
}

let _obDrawPending = false;
function drawOBChart(){
  if(_obDrawPending) return;
  _obDrawPending = true;
  requestAnimationFrame(()=>{ _obDrawPending=false; drawOBChartNow(); });
}
function drawOBChartNow(){
  const cv = document.querySelector("#obcv"); if(!cv || !D) return;
  const c = D.chart[obTf]; if(!c || !c.candles.length) return;
  const ob = c.ob_chart; if(!ob) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = cv.getBoundingClientRect();
  const W = Math.max(300, rect.width), H = Math.max(320, rect.height);
  if(cv.width !== Math.round(W*dpr) || cv.height !== Math.round(H*dpr)){
    cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
  }
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr,0,0,dpr,0,0);

  const fs = W>900 ? 15 : 12;         // Python bada font scale (v12)
  const axisW = W>900 ? 92 : 70;      // right price scale ki chaudai
  const timeH = 30;                   // neeche samay (IST)
  const plotW = W - axisW;
  const plotH = H - timeH;

  const all = c.candles, total = all.length;
  const shown = Math.min(ob.shown_count || 120, total);
  const start = total - shown;
  const vis = all.slice(start);
  const n = vis.length;
  const slot = plotW / Math.max(1, n);
  const X = i => slot*(i + 0.5);      // i = visible index
  const bw = Math.max(1, Math.min(26, slot*0.68));
  const epochX = epoch => {
    /* Zone/event wali candle ka x; chart se pehle ki ho to kinara */
    if(epoch===null || epoch===undefined) return 0;
    const idx = all.findIndex(x=>x.epoch>=epoch);
    if(idx<0) return plotW;
    return Math.max(0, Math.min(plotW, X(idx-start) - slot/2));
  };

  /* Price range: dikhti candles + live price; equilibrium aur
     support/resistance paas hon to unhe bhi jagah do, door wale
     zone chart ko sikodte nahi hain (box kinare par kat jata hai). */
  let mn = Infinity, mx = -Infinity;
  vis.forEach(x=>{ mn=Math.min(mn,x.l); mx=Math.max(mx,x.h); });
  if(D.price){ mn=Math.min(mn,D.price); mx=Math.max(mx,D.price); }
  if(!isFinite(mn) || !isFinite(mx)){ mn=0; mx=1; }
  const candleRange = (mx-mn) || 1;
  const pd = ob.premium_discount;
  const expandTo = [pd.equilibrium, ob.levels.resistance.value,
                    ob.levels.support.value];
  /* Sabse paas ka OB aur liquidity line paas hon to chart mein
     dikhne chahiye; door wale zone chart ko sikodte nahi. */
  if(ob.nearest_ob) expandTo.push(ob.nearest_ob.top, ob.nearest_ob.bottom);
  (ob.eq_chart||[]).forEach(e=>expandTo.push(e.value));
  expandTo.forEach(v=>{
      if(v >= mn - candleRange*0.35 && v <= mx + candleRange*0.35){
        mn = Math.min(mn,v); mx = Math.max(mx,v);
      }
    });
  const rg = (mx-mn) || 1; mn -= rg*0.05; mx += rg*0.05;
  const Y = val => plotH * (mx-val)/(mx-mn);
  const clampY = y => Math.max(0, Math.min(plotH, y));

  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = OB_COL.bg; ctx.fillRect(0,0,W,H);
  ctx.font = fs+"px "+OB_FONT;
  ctx.textBaseline = "middle";

  /* ---- Premium (uper, halka laal) / Discount (neeche, hara),
     beech mein equilibrium dotted line ---- */
  const yEq = clampY(Y(pd.equilibrium));
  ctx.fillStyle = "rgba(248,81,73,.08)";
  ctx.fillRect(0, 0, plotW, yEq);
  ctx.fillStyle = "rgba(63,185,80,.08)";
  ctx.fillRect(0, yEq, plotW, Math.max(0, plotH-yEq));
  ctx.strokeStyle = "rgba(240,185,11,.7)"; ctx.setLineDash([2,5]);
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0,yEq); ctx.lineTo(plotW,yEq); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 1;
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(248,81,73,.95)";
  ctx.fillText("PREMIUM", plotW-8, Math.max(fs, yEq-fs*1.1));
  ctx.fillStyle = "rgba(63,185,80,.95)";
  ctx.fillText("DISCOUNT", plotW-8, Math.min(plotH-fs, yEq+fs*1.1));
  ctx.fillStyle = OB_COL.gold; ctx.textAlign = "left";
  ctx.fillText("Equilibrium "+fmt(pd.equilibrium), 8,
               yEq > fs*1.6 ? yEq-fs*0.9 : yEq+fs*0.9);

  /* ---- Grid + right price label ---- */
  const step = obNiceStep(mx-mn, Math.max(4, Math.round(plotH/64)));
  const dec = step>=1 ? 0 : step>=0.1 ? 1 : 2;
  for(let val=Math.ceil(mn/step)*step; val<=mx; val+=step){
    const y = Y(val);
    ctx.strokeStyle = OB_COL.grid;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.fillStyle = OB_COL.axis; ctx.textAlign = "left";
    ctx.fillText(val.toFixed(dec), plotW+8, y);
  }
  /* Samay (IST) neeche */
  const tickEvery = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(plotW/120))));
  ctx.textAlign = "center";
  for(let i=0;i<n;i++){
    if(i % tickEvery !== 0 && i !== n-1) continue;
    const x = X(i);
    ctx.strokeStyle = OB_COL.grid;
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,plotH); ctx.stroke();
    ctx.fillStyle = OB_COL.axis;
    ctx.fillText(obTimeLabel(vis[i].epoch, obTf),
                 Math.max(40, Math.min(plotW-40, x)), plotH + timeH/2);
  }
  ctx.strokeStyle = "rgba(139,149,181,.35)";
  ctx.beginPath(); ctx.moveTo(plotW,0); ctx.lineTo(plotW,plotH); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,plotH); ctx.lineTo(W,plotH); ctx.stroke();

  /* ---- Zones: Order Blocks (hara/laal box) + FVG (halka alag
     rang), label ke saath. Tick band ho to layer gayab. ---- */
  const labelSpots = [];
  const drawZone = z => {
    const x1 = epochX(z.epoch), x2 = plotW;
    if(x2-x1 < 4) return;
    const y1 = clampY(Y(z.top)), y2 = clampY(Y(z.bottom));
    if(y2-y1 < 2) return;             // dikhti range se bahar
    let fill, edge, textCol;
    if(z.layer==="ob"){
      fill = z.bias>0 ? "rgba(63,185,80,.22)" : "rgba(248,81,73,.22)";
      edge = z.bias>0 ? "rgba(63,185,80,.75)" : "rgba(248,81,73,.75)";
      textCol = z.bias>0 ? "#7ee787" : "#ffa198";
    }else{
      fill = z.bias>0 ? "rgba(88,166,255,.20)" : "rgba(188,140,255,.20)";
      edge = z.bias>0 ? "rgba(88,166,255,.7)" : "rgba(188,140,255,.7)";
      textCol = z.bias>0 ? "#79c0ff" : "#d2a8ff";
    }
    ctx.fillStyle = fill;
    ctx.fillRect(x1, y1, x2-x1, Math.max(2, y2-y1));
    ctx.strokeStyle = edge;
    ctx.strokeRect(x1, y1, x2-x1, Math.max(2, y2-y1));
    /* Label: zone ke andar uper-left; doosre label se takraye to
       thoda neeche sarka do, jagah hi na ho to chhod do. */
    const txt = z.label + (z.layer==="ob" && z.kind==="Swing" ? " (Swing)" : "")
              + (z.status==="Tested" ? " · Tested" : "");
    ctx.font = "bold "+(fs-2)+"px "+OB_FONT;
    const tw = ctx.measureText(txt).width;
    let lx = Math.min(x1+5, Math.max(4, plotW-tw-12));
    let ly = y1 + fs*0.75;
    for(let tries=0; tries<4; tries++){
      const clash = labelSpots.some(s =>
        Math.abs(s.y-ly) < fs && lx < s.x+s.w && s.x < lx+tw+8);
      if(!clash) break;
      ly += fs + 3;
    }
    if(ly < plotH-fs*0.5){
      ctx.fillStyle = "rgba(11,16,36,.78)";
      ctx.fillRect(lx-3, ly-fs*0.62, tw+8, fs+4);
      ctx.fillStyle = textCol; ctx.textAlign = "left";
      ctx.fillText(txt, lx+1, ly);
      labelSpots.push({x:lx-3, y:ly, w:tw+8});
    }
    ctx.font = fs+"px "+OB_FONT;
  };
  (ob.chart_zones||[]).forEach(z=>{
    if(z.layer==="ob" && !obLayers.ob) return;
    if(z.layer==="fvg" && !obLayers.fvg) return;
    drawZone(z);
  });

  /* ---- Support / Resistance (swing high/low) ---- */
  if(obLayers.sr){
    const srLine = (value, name, col) => {
      if(value<mn || value>mx) return;
      const y = Y(value);
      ctx.strokeStyle = col; ctx.setLineDash([9,5]); ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth = 1;
      const txt = name+" "+fmt(value);
      ctx.font = "bold "+(fs-2)+"px "+OB_FONT;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = "rgba(11,16,36,.78)";
      ctx.fillRect(plotW-tw-14, y-fs-5, tw+8, fs+4);
      ctx.fillStyle = col; ctx.textAlign = "left";
      ctx.fillText(txt, plotW-tw-10, y-fs*0.55);
      ctx.font = fs+"px "+OB_FONT;
    };
    srLine(ob.levels.resistance.value, "Resistance", OB_COL.down);
    srLine(ob.levels.support.value, "Support", OB_COL.up);
  }

  /* ---- EQH/EQL liquidity dashed line label ke saath ---- */
  if(obLayers.liq) (ob.eq_chart||[]).forEach(e=>{
    if(e.value<mn || e.value>mx) return;
    const y = Y(e.value);
    const col = e.name==="EQH" ? OB_COL.eqh : OB_COL.eql;
    ctx.strokeStyle = col; ctx.setLineDash([2,4]); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 1;
    const txt = e.name+" liquidity "+fmt(e.value);
    ctx.font = "bold "+(fs-2)+"px "+OB_FONT;
    const tw = ctx.measureText(txt).width;
    ctx.fillStyle = "rgba(11,16,36,.78)";
    ctx.fillRect(5, y-fs-5, tw+8, fs+4);
    ctx.fillStyle = col; ctx.textAlign = "left";
    ctx.fillText(txt, 9, y-fs*0.55);
    ctx.font = fs+"px "+OB_FONT;
  });

  /* ---- Candles ---- */
  vis.forEach((x,i)=>{
    const up = x.c>=x.o, col = up?OB_COL.up:OB_COL.down;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(i),Y(x.h)); ctx.lineTo(X(i),Y(x.l)); ctx.stroke();
    const y1 = Y(Math.max(x.o,x.c)), y2 = Y(Math.min(x.o,x.c));
    ctx.fillRect(X(i)-bw/2, y1, bw, Math.max(1,y2-y1));
  });

  /* ---- BOS/CHoCH label candle par (haal ke 10 dikhte hue) ---- */
  const visibleBreaks = (ob.chart_breaks||ob.recent_breaks||[])
    .filter(b=>b.epoch>=vis[0].epoch).slice(0,10);
  visibleBreaks.forEach(b=>{
    const idx = all.findIndex(x=>x.epoch>=b.epoch);
    if(idx<start || idx>=total) return;
    if(b.level<mn || b.level>mx) return;
    const x = X(idx-start), y = Y(b.level);
    const col = b.bias>0 ? OB_COL.up : OB_COL.down;
    const txt = b.kind;
    ctx.font = "bold "+(fs-2)+"px "+OB_FONT;
    const tw = ctx.measureText(txt).width + 10;
    const bx = Math.max(2, Math.min(plotW-tw-2, x-tw/2));
    const by = b.bias>0 ? Math.min(plotH-fs-6, y+12) : Math.max(2, y-12-fs-4);
    ctx.fillStyle = col;
    ctx.beginPath();
    if(b.bias>0){ ctx.moveTo(x,y+3); ctx.lineTo(x-6,y+11); ctx.lineTo(x+6,y+11); }
    else{ ctx.moveTo(x,y-3); ctx.lineTo(x-6,y-11); ctx.lineTo(x+6,y-11); }
    ctx.closePath(); ctx.fill();
    ctx.fillRect(bx, by, tw, fs+5);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.fillText(txt, bx+tw/2, by+(fs+5)/2);
    ctx.font = fs+"px "+OB_FONT;
  });

  /* ---- Live price dotted line + right label ---- */
  if(D.price && D.price>=mn && D.price<=mx){
    const y = Y(D.price);
    const last = all[total-1];
    const col = D.price >= last.o ? OB_COL.up : OB_COL.down;
    ctx.strokeStyle = col; ctx.setLineDash([5,4]);
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.setLineDash([]);
    const boxH = fs+10;
    const by = Math.max(0, Math.min(plotH-boxH, y-boxH/2));
    ctx.fillStyle = col;
    ctx.fillRect(plotW+1, by, axisW-2, boxH);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.font = "bold "+fs+"px "+OB_FONT;
    ctx.fillText(fmt(D.price), plotW+axisW/2, by+boxH/2);
    ctx.font = fs+"px "+OB_FONT;
  }
  ctx.textBaseline = "alphabetic";
}
