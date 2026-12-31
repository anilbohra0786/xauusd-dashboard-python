"use strict";
/* chart.js — TradingView-style candlestick chart (Home + Chart page).
   - Hari/laal bhari candles + wick, halki grid, right side price scale,
     neeche time scale aur alag hisse mein tick-volume bars.
   - Mouse/touch par dotted crosshair, right scale par price label,
     neeche time label, uper-left OHLC legend.
   - Wheel/pinch zoom + drag pan; zoom/pan haalat global state mein hai,
     isliye 10-sec refresh/render par reset nahi hoti. User aakhri candle
     par ho to nayi candle aane par chart khud aage badhta hai; peeche
     pan kiya ho to wahi candles dikhti rehti hain. Dikhne wali candle
     sankhya "Candles shown" slider (50-500) se aati hai, zoom bhi
     wahi sankhya badalta hai. Data 500 candle tak aata hai jahan
     history hai (core/history_cache.py).
   - Last price dotted line + right scale par rang wala label
     (uper hara, neeche laal) candle-close countdown ke saath.
   Overlay haalat (13 indicator, select se tick) app.js ke global `overlays` state se aate hain. */

const TF_MINUTES = {"3m":3,"5m":5,"15m":15,"30m":30,"45m":45,"1h":60,
                    "4h":240,"1d":1440,"1w":10080,"1M":43200};
const CHART_FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const COL = {bg:"#0b1024", grid:"rgba(139,149,181,.14)",
             axis:"#8b95b5", text:"#e8ecf6", muted:"#8b95b5",
             up:"#3fb950", down:"#f85149", gold:"#f0b90b",
             cross:"rgba(196,203,228,.55)"};

/* Har timeframe ki apni view haalat: kitni candles dikhein (count) aur
   right se kitni candles peeche hain (shift, 0 = aakhri candle par).
   Count "Candles shown" slider (app.js ka candlesShown, 50-500) se
   aata hai; wheel/pinch zoom bhi wahi sankhya badalta hai. Count
   chaahi hui sankhya hai - data kam ho to chart utni hi candle
   dikhayega jitni hain, lekin slider ki sankhya yaad rahegi. */
const chartViews = {};
const chartMouse = {x:null, y:null, inside:false};
function chartView(tf, total){
  if(!chartViews[tf]) chartViews[tf] = {count:candlesShown, shift:0,
                                        lastEpoch:null};
  const v = chartViews[tf];
  v.count = Math.max(10, Math.min(500, v.count));
  v.shift = Math.max(0, Math.min(v.shift, Math.max(0,total-5)));
  return v;
}

/* IST time label (candle epoch seconds mein aata hai) */
/* Formatter ek hi baar banta hai - pehle har label par naya
   Intl.DateTimeFormat banta tha, jo Edge mein bahut bhaari padta
   tha aur chart redraw ke saath page hang kar deta tha. */
const IST_FMT = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",
  day:"2-digit",month:"short",year:"2-digit",hour:"2-digit",
  minute:"2-digit",hour12:false});
function istParts(epoch){
  const p = IST_FMT.formatToParts(new Date(epoch*1000));
  const o={}; p.forEach(x=>{o[x.type]=x.value;}); return o;
}
function timeLabel(epoch, tf){
  const o = istParts(epoch);
  if(tf==="1M") return o.month+" '"+o.year;
  if(tf==="1w"||tf==="1d") return o.day+" "+o.month;
  return o.hour+":"+o.minute;
}
function timeLabelFull(epoch, tf){
  const o = istParts(epoch);
  if(tf==="1M") return o.month+" 20"+o.year;
  if(tf==="1w"||tf==="1d") return o.day+" "+o.month+" 20"+o.year;
  return o.day+" "+o.month+" "+o.hour+":"+o.minute;
}
/* Candle band hone mein bacha samay (countdown label ke liye) */
function candleCountdown(tf, lastEpoch){
  const mins = TF_MINUTES[tf]; if(!mins || !lastEpoch) return "";
  let closeEpoch;
  if(tf==="1M"){
    const d = new Date(lastEpoch*1000);
    closeEpoch = Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 1)/1000;
  }else{
    closeEpoch = lastEpoch + mins*60;
  }
  let s = Math.max(0, Math.round(closeEpoch - Date.now()/1000));
  const d = Math.floor(s/86400); s -= d*86400;
  const h = Math.floor(s/3600); s -= h*3600;
  const m = Math.floor(s/60); const sec = s - m*60;
  const p2 = n => String(n).padStart(2,"0");
  if(d>0) return d+"d "+p2(h)+":"+p2(m)+":"+p2(sec);
  if(h>0) return p2(h)+":"+p2(m)+":"+p2(sec);
  return p2(m)+":"+p2(sec);
}
/* Price scale ke liye saaf-saaf tick step (1/2/5 × 10^n) */
function niceStep(range, target){
  const raw = range/Math.max(1,target);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw/mag;
  return (norm<1.5?1:norm<3.5?2:norm<7.5?5:10)*mag;
}

/* Draw coalesce: mouse ghumane / countdown / refresh se ek saath
   kai draw maang aaye to keval ek draw agle frame mein hota hai.
   Pehle har pointermove aur har second poora chart turant dobara
   banta tha - kamzor computer par Edge page hang (RESULT_CODE_HUNG)
   kar deta tha (31 Dec 2026). */
let _drawPending = false;
function drawChart(){
  if(_drawPending) return;
  _drawPending = true;
  requestAnimationFrame(()=>{ _drawPending=false; drawChartNow(); });
}
function drawChartNow(){
  const cv = document.querySelector("#cv"); if(!cv || !D) return;
  const c = D.chart[chartTf]; if(!c || !c.candles.length) return;
  attachChartEvents(cv);

  const dpr = window.devicePixelRatio || 1;
  const rect = cv.getBoundingClientRect();
  const W = Math.max(300, rect.width), H = Math.max(300, rect.height);
  if(cv.width !== Math.round(W*dpr) || cv.height !== Math.round(H*dpr)){
    cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
  }
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr,0,0,dpr,0,0);

  const fs = W>900 ? 15 : 12;         // Python bada font scale (v12)
  const axisW = W>900 ? 92 : 70;      // right price scale ki chaudai
  const timeH = 30;                   // neeche time scale
  const plotW = W - axisW;
  const volH = Math.round((H-timeH)*0.13);
  const priceH = H - timeH - volH;
  const volTop = priceH, volBot = H - timeH;

  const all = c.candles, total = all.length;
  const v = chartView(chartTf, total);
  /* Nayi candle aayi ho aur user peeche pan kiye ho, to shift utna hi
     badha do taaki wahi candles dikhti rahein; aakhri candle par ho
     (shift 0) to chart khud aage badhega. */
  const lastEpoch = all[total-1].epoch;
  if(v.lastEpoch && lastEpoch > v.lastEpoch && v.shift > 0){
    const mins = TF_MINUTES[chartTf] || 15;
    v.shift += Math.max(1, Math.round((lastEpoch - v.lastEpoch)/(mins*60)));
    v.shift = Math.min(v.shift, Math.max(0,total-5));
  }
  v.lastEpoch = lastEpoch;

  const effCount = Math.min(v.count, total);   // data kam ho to utni hi
  const end = total - v.shift;                 // exclusive
  const start = Math.max(0, end - effCount);
  const vis = all.slice(start, end);
  const n = vis.length;
  const slot = plotW / Math.max(1, effCount);
  const rightGap = (effCount - n) * slot;      // left par khaali jagah jab peeche pan ho
  const X = i => rightGap + slot*(i + 0.5);    // i = visible index
  const bw = Math.max(1, Math.min(28, slot*0.68));

  /* Price range: dikhti candles + chalu overlay lines + last price */
  let mn = Infinity, mx = -Infinity;
  vis.forEach(x=>{ mn=Math.min(mn,x.l); mx=Math.max(mx,x.h); });
  const series = key => {
    if(key.startsWith("st_")){
      const def = OVERLAY_DEFS.find(d=>d.k===key);
      return def && c.st_all ? c.st_all[def.label] : null;
    }
    return c[key] || null;
  };
  OVERLAY_DEFS.forEach(d=>{
    if(!overlays[d.k] || d.k==="ob" || d.k==="fvg" ||
       d.k==="levels" || d.k==="fib") return;
    const arr = series(d.k); if(!arr) return;
    for(let i=start;i<end;i++){
      const val = arr[i];
      if(val!==null && val!==undefined){ mn=Math.min(mn,val); mx=Math.max(mx,val); }
    }
  });
  if(D.price){ mn=Math.min(mn,D.price); mx=Math.max(mx,D.price); }
  if(!isFinite(mn) || !isFinite(mx)){ mn=0; mx=1; }
  const rg = (mx-mn) || 1; mn -= rg*0.06; mx += rg*0.06;
  const Y = val => priceH * (mx-val)/(mx-mn);
  const priceAtY = y => mx - (y/priceH)*(mx-mn);

  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = COL.bg; ctx.fillRect(0,0,W,H);
  ctx.font = fs+"px "+CHART_FONT;
  ctx.textBaseline = "middle";

  /* ---- Label de-overlap ----
     Level/OB/FVG/Fib/EQ/SR label seedhe nahi bante: queue mein jate
     hain, phir flushLabels() takrane wale label ko uper-neeche sarak
     kar alag karta hai (asal level par chhoti connector line ke saath),
     taaki "Round 25" aur "Kal High" jaise paas-paas level ek dusre par
     na chadhein. Uper-left OHLC legend ki jagah bhi khaali rakhi jati hai. */
  const labelJobs = [];
  const queueLabel = (txt, x, y, color, align, bold)=>{
    ctx.font = (bold?"bold ":"")+fs+"px "+CHART_FONT;
    const tw = ctx.measureText(txt).width;
    ctx.font = fs+"px "+CHART_FONT;
    let x1 = align==="right" ? x-tw : align==="center" ? x-tw/2 : x;
    x1 = Math.max(2, Math.min(plotW-tw-2, x1));
    labelJobs.push({txt, x1, x2:x1+tw, y, trueY:y, color, bold:!!bold,
                    h:fs+6});
  };
  const flushLabels = ()=>{
    if(!labelJobs.length) return;
    const hasIndLine = OVERLAY_DEFS.some(d=>overlays[d.k] &&
      d.k!=="ob" && d.k!=="fvg" && d.k!=="levels" && d.k!=="fib");
    const legendH = hasIndLine ? fs*2+18 : fs+14;
    const placed = [{x1:6, x2:Math.min(plotW-8, fs*32),
                     y:6+legendH/2, h:legendH}];
    const xOverlap = (a,b)=> a.x1 < b.x2+4 && a.x2 > b.x1-4;
    labelJobs.sort((a,b)=>a.y-b.y);
    labelJobs.forEach(j=>{
      j.y = Math.max(j.h/2+2, Math.min(priceH-j.h/2-2, j.y));
      let moved = true, guard = 0;
      while(moved && guard++ < 60){
        moved = false;
        for(const p of placed){
          if(xOverlap(j,p) && Math.abs(j.y-p.y) < (j.h+p.h)/2+2){
            j.y = p.y + (j.h+p.h)/2 + 2;
            moved = true;
          }
        }
      }
      placed.push(j);
    });
    /* Neeche jagah khatam ho to peeche se uper ki taraf sarakao */
    for(let i=labelJobs.length-1;i>=0;i--){
      const j = labelJobs[i];
      if(j.y > priceH-j.h/2-2) j.y = priceH-j.h/2-2;
      let moved = true, guard = 0;
      while(moved && guard++ < 60){
        moved = false;
        for(let k=i+1;k<labelJobs.length;k++){
          const p = labelJobs[k];
          if(xOverlap(j,p) && j.y > p.y-(j.h+p.h)/2-2 && j.y < p.y){
            j.y = p.y - (j.h+p.h)/2 - 2;
            moved = true;
          }
        }
      }
      j.y = Math.max(j.h/2+2, j.y);
    }
    labelJobs.forEach(j=>{
      if(Math.abs(j.y-j.trueY) > 2){
        ctx.strokeStyle = "rgba(196,203,228,.45)"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(j.x1+2, j.y); ctx.lineTo(j.x1+2, j.trueY);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(11,16,36,.78)";
      ctx.fillRect(j.x1-4, j.y-j.h/2, (j.x2-j.x1)+8, j.h);
      ctx.font = (j.bold?"bold ":"")+fs+"px "+CHART_FONT;
      ctx.fillStyle = j.color; ctx.textAlign = "left";
      ctx.fillText(j.txt, j.x1, j.y);
      ctx.font = fs+"px "+CHART_FONT;
    });
    labelJobs.length = 0;
  };

  /* ---- Grid + right price scale ---- */
  const step = niceStep(mx-mn, Math.max(4, Math.round(priceH/64)));
  const dec = step>=1 ? 0 : step>=0.1 ? 1 : 2;
  ctx.lineWidth = 1;
  for(let val=Math.ceil(mn/step)*step; val<=mx; val+=step){
    const y = Y(val);
    ctx.strokeStyle = COL.grid;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.fillStyle = COL.axis; ctx.textAlign = "left";
    ctx.fillText(val.toFixed(dec), plotW+8, y);
  }
  /* Vertical grid + time scale labels */
  const tickEvery = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(plotW/110))));
  ctx.textAlign = "center";
  for(let i=0;i<n;i++){
    if(i % tickEvery !== 0 && i !== n-1) continue;
    const x = X(i);
    ctx.strokeStyle = COL.grid;
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,volBot); ctx.stroke();
    ctx.fillStyle = COL.axis;
    const lbl = timeLabel(vis[i].epoch, chartTf);
    ctx.fillText(lbl, Math.max(34, Math.min(plotW-34, x)), volBot + timeH/2);
  }
  /* Volume pane ki uper wali rekha */
  ctx.strokeStyle = "rgba(139,149,181,.25)";
  ctx.beginPath(); ctx.moveTo(0,volTop); ctx.lineTo(W,volTop); ctx.stroke();
  ctx.strokeStyle = "rgba(139,149,181,.35)";
  ctx.beginPath(); ctx.moveTo(plotW,0); ctx.lineTo(plotW,volBot); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,volBot); ctx.lineTo(W,volBot); ctx.stroke();

  /* ---- Premium/Discount shading (keval Order Block Chart page) ----
     Equilibrium ke uper Premium (halka laal), neeche Discount
     (halka hara); label right kinare par. */
  const onOBChart = (typeof OB_CHART_TAB!=="undefined" && activeTab===OB_CHART_TAB);
  if(onOBChart && c.premium_discount){
    const pd = c.premium_discount;
    const yEq = Y(Math.max(mn, Math.min(mx, pd.equilibrium)));
    ctx.fillStyle = "rgba(248,81,73,.07)";
    ctx.fillRect(0, 0, plotW, Math.max(0,yEq));
    ctx.fillStyle = "rgba(63,185,80,.07)";
    ctx.fillRect(0, yEq, plotW, Math.max(0,priceH-yEq));
    ctx.strokeStyle = "rgba(240,185,11,.65)"; ctx.setLineDash([7,5]);
    ctx.beginPath(); ctx.moveTo(0,yEq); ctx.lineTo(plotW,yEq); ctx.stroke();
    ctx.setLineDash([]);
    queueLabel("PREMIUM", plotW-8, Math.max(fs, yEq-fs),
               "rgba(248,81,73,.95)", "right");
    queueLabel("DISCOUNT", plotW-8, Math.min(priceH-fs, yEq+fs),
               "rgba(63,185,80,.95)", "right");
    queueLabel("Equilibrium "+fmt(pd.equilibrium), 8, yEq-fs*0.8,
               COL.gold, "left");
  }

  /* ---- Zones: Order Blocks / FVG ---- */
  const zone = (z,color,label)=>{
    const zi = all.findIndex(x=>x.epoch>=z.epoch);
    const from = zi<0 ? 0 : zi;
    const x1 = X(Math.max(0,from-start)) - slot/2;
    const x2 = X(n-1) + slot/2;
    if(x2<0 || x1>plotW) return;
    const y1 = Y(z.top), y2 = Y(z.bottom);
    ctx.fillStyle = color;
    ctx.fillRect(Math.max(0,x1), y1, Math.min(plotW,x2)-Math.max(0,x1),
                 Math.max(2,y2-y1));
    ctx.strokeStyle = color.replace(/\.[0-9]+\)$/, ".55)");
    ctx.strokeRect(Math.max(0,x1), y1, Math.min(plotW,x2)-Math.max(0,x1),
                   Math.max(2,y2-y1));
    if(x1+4 < plotW-40)
      queueLabel(label, Math.max(4,x1+4), y1+fs*0.75, COL.text, "left");
  };
  if(overlays.ob && c.obs) c.obs.forEach(o=>zone(o,
    o.bias>0?"rgba(63,185,80,.20)":"rgba(248,81,73,.20)",
    (o.bias>0?"Bullish ":"Bearish ")+(o.kind==="Swing"?"Swing OB":"Internal OB")));
  if(overlays.fvg && c.fvgs) c.fvgs.forEach(f=>zone(f,
    f.bias>0?"rgba(88,166,255,.18)":"rgba(188,140,255,.18)",
    (f.bias>0?"Bullish ":"Bearish ")+"FVG"));

  /* ---- Fibonacci zones + lines ---- */
  if(overlays.fib && D.fibonacci && D.fibonacci.levels){
    const fl = D.fibonacci.levels;
    const zoneCols = ["rgba(154,164,178,.10)","rgba(34,184,207,.10)",
      "rgba(12,166,120,.10)","rgba(55,178,77,.10)",
      "rgba(148,216,45,.08)","rgba(240,185,11,.08)"];
    for(let i=0;i<fl.length-1;i++){
      const yTop = Y(Math.min(mx,fl[i].value));
      const yBot = Y(Math.max(mn,fl[i+1].value));
      if(yBot<=yTop) continue;
      ctx.fillStyle = zoneCols[i] || "rgba(154,164,178,.08)";
      ctx.fillRect(0,yTop,plotW,yBot-yTop);
    }
    fl.forEach(l=>{
      if(l.value<mn || l.value>mx) return;
      const y = Y(l.value);
      ctx.strokeStyle = l.color; ctx.lineWidth = l.nearest?2.2:1.3;
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
      ctx.lineWidth = 1;
      queueLabel("Fib "+l.label+" — "+fmt(l.value), plotW-6, y-fs/2-1,
                 l.color, "right", l.nearest);
    });
  }

  /* ---- Important levels ---- */
  if(overlays.levels && c.levels) c.levels.forEach(l=>{
    if(l.value<mn || l.value>mx) return;
    const y = Y(l.value);
    ctx.strokeStyle = "rgba(240,185,11,.45)"; ctx.setLineDash([3,4]);
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.setLineDash([]);
    queueLabel(l.name+" "+fmt(l.value), 6, y-fs/2-1, COL.gold, "left");
  });

  /* ---- EQH/EQL liquidity lines + nearest support/resistance
     (keval Order Block Chart page) ---- */
  if(onOBChart && c.eq_levels) c.eq_levels.forEach(e=>{
    if(e.value<mn || e.value>mx) return;
    const y = Y(e.value);
    const col = e.name==="EQH" ? "#39c5cf" : "#f0883e";
    ctx.strokeStyle = col; ctx.setLineDash([2,4]);
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.setLineDash([]);
    queueLabel(e.name+" "+fmt(e.value), 8, y-fs*0.8, col, "left");
  });
  if(onOBChart && overlays.levels && D.levels){
    const sr = [...(D.levels.resistance||[]).slice(0,3).map(l=>({...l,sr:"Resistance"})),
                ...(D.levels.support||[]).slice(0,3).map(l=>({...l,sr:"Support"}))];
    sr.forEach(l=>{
      if(l.value<mn || l.value>mx) return;
      const y = Y(l.value);
      ctx.strokeStyle = l.sr==="Resistance" ? "rgba(248,81,73,.55)" : "rgba(63,185,80,.55)";
      ctx.setLineDash([9,5]);
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
      ctx.setLineDash([]);
      queueLabel(l.sr+" "+fmt(l.value), plotW-8, y-fs*0.8,
                 l.sr==="Resistance" ? COL.down : COL.up, "right");
    });
  }

  /* ---- Candles ---- */
  vis.forEach((x,i)=>{
    const up = x.c>=x.o, col = up?COL.up:COL.down;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(i),Y(x.h)); ctx.lineTo(X(i),Y(x.l)); ctx.stroke();
    const y1 = Y(Math.max(x.o,x.c)), y2 = Y(Math.min(x.o,x.c));
    ctx.fillRect(X(i)-bw/2, y1, bw, Math.max(1,y2-y1));
  });

  /* ---- Indicator lines (har toggle apni series, apna rang) ---- */
  const line = (arr,color,width)=>{
    if(!arr) return;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); let started = false;
    for(let i=0;i<n;i++){
      const val = arr[start+i];
      if(val===null || val===undefined){ started=false; continue; }
      if(!started){ ctx.moveTo(X(i),Y(val)); started=true; }
      else ctx.lineTo(X(i),Y(val));
    }
    ctx.stroke(); ctx.lineWidth = 1;
  };
  OVERLAY_DEFS.forEach(d=>{
    if(!overlays[d.k]) return;
    if(d.k==="ob"||d.k==="fvg"||d.k==="levels"||d.k==="fib") return;
    line(series(d.k), d.color, d.k==="vwap"?1.8:d.k.startsWith("st_")?1.4:1.1);
  });

  /* Queue wale label ab banao - takraav sarak kar alag, candle/line ke uper */
  flushLabels();

  /* ---- BOS/CHoCH markers (keval Order Block Chart page) ----
     Event wali candle par teer (arrow) + chhota label. */
  if(onOBChart && c.events) c.events.forEach(ev=>{
    const idx = all.findIndex(x=>x.epoch>=ev.epoch);
    if(idx<start || idx>=end) return;
    if(ev.level<mn || ev.level>mx) return;
    const x = X(idx-start), y = Y(ev.level);
    const col = ev.bias>0 ? COL.up : COL.down;
    ctx.fillStyle = col;
    ctx.beginPath();
    if(ev.bias>0){ ctx.moveTo(x,y+16); ctx.lineTo(x-7,y+28); ctx.lineTo(x+7,y+28); }
    else{ ctx.moveTo(x,y-16); ctx.lineTo(x-7,y-28); ctx.lineTo(x+7,y-28); }
    ctx.closePath(); ctx.fill();
    const tag = ev.text.includes("CHoCH") ? "CHoCH" : "BOS";
    const kind = ev.text.startsWith("Swing") ? "Swing " : "";
    ctx.font = "bold "+(fs-2)+"px "+CHART_FONT;
    ctx.textAlign = "center";
    ctx.fillText(kind+tag, x, ev.bias>0 ? y+28+fs : y-28-fs+4);
    ctx.font = fs+"px "+CHART_FONT;
  });

  /* ---- Volume bars (alag hisse mein, halke rang) ---- */
  const maxV = Math.max(1, ...vis.map(x=>x.v||0));
  vis.forEach((x,i)=>{
    ctx.fillStyle = x.c>=x.o ? "rgba(63,185,80,.45)" : "rgba(248,81,73,.45)";
    const vh = (volH-6)*(x.v||0)/maxV;
    ctx.fillRect(X(i)-bw/2, volBot-vh, bw, Math.max(1,vh));
  });
  ctx.fillStyle = COL.axis; ctx.textAlign = "left";
  ctx.fillText("Vol", 6, volTop+fs*0.75);

  /* ---- Last price line + right scale label + countdown ---- */
  const last = all[total-1];
  if(D.price && D.price>=mn && D.price<=mx){
    const y = Y(D.price);
    const up = D.price >= last.o;
    const col = up ? COL.up : COL.down;
    ctx.strokeStyle = col; ctx.setLineDash([5,4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(plotW,y); ctx.stroke();
    ctx.setLineDash([]);
    const cd = candleCountdown(chartTf, last.epoch);
    const boxH = cd ? fs*2+10 : fs+10;
    const by = Math.max(0, Math.min(priceH-boxH, y-boxH/2));
    ctx.fillStyle = col;
    ctx.fillRect(plotW+1, by, axisW-2, boxH);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.font = "bold "+fs+"px "+CHART_FONT;
    ctx.fillText(fmt(D.price), plotW+axisW/2, cd ? by+fs*0.75 : by+boxH/2);
    if(cd){
      ctx.font = (fs-2)+"px "+CHART_FONT;
      ctx.fillText(cd, plotW+axisW/2, by+fs*1.75);
    }
    ctx.font = fs+"px "+CHART_FONT;
  }

  /* ---- Crosshair + OHLC legend ---- */
  let focus = n-1;
  if(chartMouse.inside && chartMouse.x!==null && chartMouse.x<plotW){
    focus = Math.max(0, Math.min(n-1,
      Math.floor((chartMouse.x-rightGap)/slot)));
  }
  const fc = vis[focus];
  if(chartMouse.inside && chartMouse.x!==null){
    const cx = X(focus);
    const cy = Math.max(0, Math.min(volBot, chartMouse.y));
    ctx.strokeStyle = COL.cross; ctx.setLineDash([4,4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx,0); ctx.lineTo(cx,volBot); ctx.stroke();
    if(cy<=priceH){
      ctx.beginPath(); ctx.moveTo(0,cy); ctx.lineTo(plotW,cy); ctx.stroke();
      /* Right scale par crosshair price label */
      const pTxt = fmt(priceAtY(cy));
      ctx.fillStyle = "#2a3464";
      ctx.fillRect(plotW+1, Math.max(0,cy-(fs+8)/2), axisW-2, fs+8);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center";
      ctx.fillText(pTxt, plotW+axisW/2, cy);
    }
    /* Neeche time label */
    const tTxt = timeLabelFull(fc.epoch, chartTf);
    ctx.font = fs+"px "+CHART_FONT;
    const tw = ctx.measureText(tTxt).width + 16;
    const tx = Math.max(0, Math.min(plotW-tw, cx-tw/2));
    ctx.fillStyle = "#2a3464";
    ctx.fillRect(tx, volBot+2, tw, timeH-4);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.fillText(tTxt, tx+tw/2, volBot+timeH/2);
    ctx.setLineDash([]);
  }

  /* OHLC legend (uper-left): crosshair wali candle, warna aakhri */
  if(fc){
    const chg = fc.c - fc.o;
    const chgPct = fc.o ? chg/fc.o*100 : 0;
    const up = chg>=0;
    const title = "XAUUSD · "+chartTf;
    const ohlc = "O "+fmt(fc.o)+"  H "+fmt(fc.h)+"  L "+fmt(fc.l)+
                 "  C "+fmt(fc.c);
    const chgTxt = (up?"+":"")+fmt(chg)+" ("+(up?"+":"")+fmt(chgPct)+"%)";
    ctx.font = "bold "+fs+"px "+CHART_FONT;
    const w1 = ctx.measureText(title).width;
    ctx.font = fs+"px "+CHART_FONT;
    const w2 = ctx.measureText(ohlc).width;
    const w3 = ctx.measureText(chgTxt).width;
    /* Chalu indicators ke value (focus candle par), dusri line mein */
    const indParts = [];
    OVERLAY_DEFS.forEach(d=>{
      if(!overlays[d.k]) return;
      if(d.k==="ob"||d.k==="fvg"||d.k==="levels"||d.k==="fib") return;
      const arr = series(d.k);
      const val = arr ? arr[start+focus] : null;
      if(val!==null && val!==undefined)
        indParts.push({txt:d.label+" "+fmt(val), color:d.color});
    });
    let indW = 0;
    indParts.forEach(p=>{ indW += ctx.measureText(p.txt).width + 14; });
    const boxW = Math.min(plotW-8, Math.max(w1+w2+w3+36, indW+16));
    const boxH = indParts.length ? fs*2+18 : fs+14;
    ctx.fillStyle = "rgba(11,16,36,.82)";
    ctx.fillRect(6,6,boxW,boxH);
    ctx.strokeStyle = "rgba(139,149,181,.35)";
    ctx.strokeRect(6,6,boxW,boxH);
    let lx = 14; const ly = 6 + (fs+14)/2;
    ctx.textAlign = "left";
    ctx.font = "bold "+fs+"px "+CHART_FONT; ctx.fillStyle = COL.gold;
    ctx.fillText(title, lx, ly); lx += w1+12;
    ctx.font = fs+"px "+CHART_FONT; ctx.fillStyle = COL.text;
    ctx.fillText(ohlc, lx, ly); lx += w2+12;
    ctx.fillStyle = up ? COL.up : COL.down;
    ctx.fillText(chgTxt, lx, ly);
    if(indParts.length){
      let ix = 14; const iy = 6 + fs + 14 + fs/2;
      indParts.forEach(p=>{
        if(ix + ctx.measureText(p.txt).width > boxW) return;
        ctx.fillStyle = p.color;
        ctx.fillText(p.txt, ix, iy);
        ix += ctx.measureText(p.txt).width + 14;
      });
    }
  }
  ctx.textBaseline = "alphabetic";
}

/* ---- Mouse / touch: crosshair, drag pan, wheel + pinch zoom ---- */
function attachChartEvents(cv){
  if(cv._tvBound) return;
  cv._tvBound = true;
  cv.style.cursor = "crosshair";
  cv.style.touchAction = "none";
  const pointers = new Map();
  let drag = null, pinchDist = null;

  const pos = e => {
    const r = cv.getBoundingClientRect();
    return {x:e.clientX-r.left, y:e.clientY-r.top, w:r.width};
  };
  const view = () => {
    const c = D && D.chart[chartTf];
    return c ? chartView(chartTf, c.candles.length) : null;
  };

  cv.addEventListener("pointermove", e=>{
    const p = pos(e);
    /* Sirf dabaye hue pointer gino — warna bina dabaye mouse ghumane
       par bhi pointer jud jayega aur drag pan pinch samajh baithega. */
    if(pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    chartMouse.x = p.x; chartMouse.y = p.y; chartMouse.inside = true;
    const v = view(); if(!v){ drawChart(); return; }
    if(pointers.size===2){
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x-pts[1].x, pts[0].y-pts[1].y);
      if(pinchDist && dist>0){
        /* Zoom slider wali sankhya hi badle, taaki dono sync rahein */
        setCandlesShown(v.count * pinchDist/dist, true);
      }
      pinchDist = dist;
    }else if(drag){
      const total = (D.chart[chartTf]||{candles:[]}).candles.length;
      const slot = (p.w-92) / Math.max(1, Math.min(v.count, total||v.count));
      const moved = Math.round((p.x-drag.x)/Math.max(1,slot));
      v.shift = Math.max(0, drag.shift + moved);
    }
    drawChart();
  });
  cv.addEventListener("pointerdown", e=>{
    const p = pos(e);
    pointers.set(e.pointerId, p);
    const v = view();
    drag = v ? {x:p.x, shift:v.shift} : null;
    pinchDist = null;
    try{ cv.setPointerCapture(e.pointerId); }catch(_){}
  });
  const endPointer = e=>{
    pointers.delete(e.pointerId);
    if(pointers.size<2) pinchDist = null;
    if(pointers.size===0) drag = null;
  };
  cv.addEventListener("pointerup", endPointer);
  cv.addEventListener("pointercancel", endPointer);
  cv.addEventListener("pointerleave", ()=>{
    chartMouse.inside = false; chartMouse.x = null; chartMouse.y = null;
    drawChart();
  });
  cv.addEventListener("wheel", e=>{
    e.preventDefault();
    const v = view(); if(!v) return;
    const factor = e.deltaY>0 ? 1.15 : 1/1.15;
    /* Zoom slider wali sankhya hi badle, taaki dono sync rahein */
    setCandlesShown(v.count*factor, true);
    drawChart();
  }, {passive:false});
  cv.addEventListener("dblclick", ()=>{
    const c = D && D.chart[chartTf];
    if(c) chartViews[chartTf] = {count:candlesShown,
                                 shift:0, lastEpoch:c.candles[c.candles.length-1].epoch};
    drawChart();
  });
}

/* Countdown har second tick kare (chart dikh raha ho tabhi redraw) */
setInterval(()=>{
  if(document.hidden) return;   // peeche wala tab chart na banaye
  if(D && document.querySelector("#cv") &&
     (activeTab===HOME_TAB || activeTab===CHART_TAB ||
      activeTab===OB_CHART_TAB)) drawChart();
}, 1000);
