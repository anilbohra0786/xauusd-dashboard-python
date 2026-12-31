# -*- coding: utf-8 -*-
# news/headlines.py - RSS channels se gold headlines laana, filter/dedupe, News tab ka pura data.
import json
import re
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from email.utils import parsedate_to_datetime

from core.config import IST, UTC
from core.data_feed import http_get
from news.calendar import build_calendar
from news.impact import classify, news_summary, overall_impact


RSS_FEEDS = [
    ("FXStreet", "https://www.fxstreet.com/rss/news"),
    ("US Federal Reserve", "https://www.federalreserve.gov/feeds/press_all.xml"),
    ("Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"),
    ("ZeroHedge", "https://feeds.feedburner.com/zerohedge/feed"),
    ("ECB", "https://www.ecb.europa.eu/rss/press.html"),
    ("Bank of England", "https://www.bankofengland.co.uk/rss/news"),
    ("Bank of Japan", "https://www.boj.or.jp/en/rss/whatsnew.xml"),
    ("CNBC Markets", "https://www.cnbc.com/id/100003114/device/rss/rss.html"),
    ("MarketWatch", "https://feeds.marketwatch.com/marketwatch/topstories/"),
    ("BBC Business", "https://feeds.bbci.co.uk/news/business/rss.xml"),
    ("DW News", "https://rss.dw.com/rdf/rss-en-bus"),
    ("Investing.com Commodities", "https://www.investing.com/rss/news_14.rss"),
    ("Moneycontrol", "https://www.moneycontrol.com/rss/marketreports.xml"),
    ("ET Markets", "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms"),
]
KEYWORDS = ["gold", "xauusd", "bullion", "federal reserve", "powell", "fomc",
            "rate hike", "rate cut", "interest rate", "cpi", "pce", "inflation",
            "nonfarm", "payroll", "dollar index", "dxy", "treasury yield",
            "iran", "hormuz", "tariff", "ceasefire", "sanction", "us dollar"]

def parse_feed(name_url):
    name, url = name_url
    try:
        root = ET.fromstring(http_get(url, timeout=15))
    except Exception:
        return name, []
    items = []
    for el in root.iter():
        if el.tag.rsplit("}", 1)[-1] not in ("item", "entry"):
            continue
        title = link = date = ""
        for child in el:
            tag = child.tag.rsplit("}", 1)[-1]
            if tag == "title":
                title = (child.text or "").strip()
            elif tag == "link":
                link = (child.text or child.get("href") or "").strip()
            elif tag in ("pubDate", "published", "updated", "date"):
                date = (child.text or "").strip()
        if title:
            items.append({"title": title, "link": link, "date": date, "source": name})
    return name, items[:30]

def parse_date(s):
    if not s:
        return None
    try:
        dt = parsedate_to_datetime(s)
    except Exception:
        try:
            dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception:
            return None
    if dt is not None and dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt

def build_news():
    headlines = []
    sources_ok = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        for name, items in ex.map(parse_feed, RSS_FEEDS):
            if items:
                sources_ok += 1
            for it in items:
                t = it["title"].lower()
                if any(re.search(r"\b" + re.escape(k) + r"\b", t) or k in t for k in KEYWORDS):
                    headlines.append(it)
    # biquote gold headlines
    try:
        data = json.loads(http_get(
            "https://biquote.io/api/news/market?symbol=XAUUSD&maxResults=20", timeout=9
        ).decode("utf-8", "replace"))
        raw = data if isinstance(data, list) else data.get("news") or data.get("items") or []
        for it in raw:
            title = it.get("title") or it.get("headline") or ""
            if title:
                headlines.append({"title": title, "link": it.get("url") or it.get("link") or "",
                                  "date": it.get("publishedAt") or it.get("date") or "",
                                  "source": it.get("source") or "biquote"})
        sources_ok += 1
    except Exception:
        pass
    # dedupe + date sort
    seen = set(); uniq = []
    for h in headlines:
        key = re.sub(r"\W+", "", h["title"].lower())[:80]
        if key in seen:
            continue
        seen.add(key)
        dt = parse_date(h["date"])
        h["dt"] = dt
        h["impact"] = classify(h["title"])
        # stale (>72h) aur neutral-noise filter: neutral keval gold/Fed direct ho tabhi
        if dt and dt < datetime.now(UTC) - timedelta(hours=72):
            continue
        if h["impact"] == "Neutral" and not any(k in h["title"].lower() for k in
                ("gold", "xauusd", "bullion", "federal reserve", "fomc", "powell")):
            continue
        h["summary"] = news_summary(h["title"], h["impact"])
        uniq.append(h)
    uniq.sort(key=lambda h: h["dt"] or datetime.min.replace(tzinfo=UTC), reverse=True)
    uniq = uniq[:25]
    overall = overall_impact(uniq)
    calendar = build_calendar()
    return {"overall": overall, "sources_ok": sources_ok,
            "sources_total": len(RSS_FEEDS) + 1,
            "overall_summary": news_summary("gold", overall) if overall != "Neutral" else
                "Bullish aur bearish khabrein takra rahi hain — volatility dono taraf reh sakti hai, level par candle close ka wait karo.",
            "headlines": [{"title": h["title"], "link": h["link"], "source": h["source"],
                           "impact": h["impact"], "summary": h["summary"],
                           "time_ist": h["dt"].astimezone(IST).strftime("%d %b %H:%M IST") if h["dt"] else ""}
                          for h in uniq],
            "calendar": calendar,
            "updated_ist": datetime.now(IST).strftime("%d %b %Y %H:%M:%S IST")}
