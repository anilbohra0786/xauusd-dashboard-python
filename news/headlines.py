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
# Keval gold / Fed / USD ya badi escalation wali khabar pass hogi.
# "Trump" ya "war" akele se pass nahi; GBP/INR aur India retail gold-rate
# wali noise bhi nahi (31 Dec jaanch ki dikkat).
_DIRECT = ("gold", "xauusd", "bullion", "federal reserve", "powell", "fomc",
           "dollar index", "dxy", "us dollar", "treasury yield",
           "nonfarm", "payroll", "unemployment claims", "jobless claims")
_US_DATA = ("cpi", "pce", "inflation", "interest rate", "rate hike", "rate cut")
_ESCALATION_PLACES = ("iran", "hormuz", "israel", "ukraine", "russia",
                      "taiwan", "red sea", "gaza", "lebanon", "north korea")
_ESCALATION_ACTS = ("strike", "strikes", "attack", "attacks", "missile",
                    "mines", "mining", "blockade", "invasion", "bomb",
                    "nuclear", "escalation", "retaliation", "ceasefire",
                    "sanction", "sanctions", "tariff", "tariffs")
_NOISE = ("gbp", "pound", "sterling", "rupee", "inr", "sensex",
          "nifty", "gold rate", "gold price today", "india gold price",
          "carat", "per 10 gram", "10 gram gold")
_STRONG_KEEP = ("gold", "xauusd", "bullion", "fomc", "federal reserve",
                "powell", "dollar index", "dxy")


_OTHER_CCY_START = ("euro ", "eur/usd", "australian dollar", "aud/usd",
                    "new zealand dollar", "nzd/usd", "japanese yen", "usd/jpy",
                    "canadian dollar", "usd/cad", "swiss franc", "usd/chf",
                    "gbp/usd", "pound ", "rupee ", "usd/inr")


def passes_filter(title):
    t = title.lower()
    if t.startswith("$"):
        return False   # keval ticker wala title, khabar nahi
    if ("condemn" in t or "racist" in t or "cyber" in t) and \
            "gold" not in t and "xauusd" not in t:
        return False
    # Dusri currency ki pair khabar (Euro/AUD/NZD/JPY/GBP/INR...), gold
    # seedha na ho to noise hai - Fed ka zikr hone se gold khabar nahi banti
    if t.startswith(_OTHER_CCY_START) and "gold" not in t and "xauusd" not in t:
        return False
    # India retail gold-rate / GBP / INR noise: seedha gold-Fed-DXY signal
    # na ho to hatao ("India Gold price today" jaisi khabar spot ke kaam ki nahi)
    if any(n in t for n in _NOISE) and not any(k in t for k in
            ("fomc", "federal reserve", "powell", "dollar index", "dxy",
             "xauusd", "bullion")):
        return False
    if any(k in t for k in _DIRECT):
        return True
    if re.search(r"\b(fed|usd)\b", t):
        return True
    # US data / Fed rate wali khabar, keval US/Fed context ke saath
    if any(k in t for k in _US_DATA) and any(
            k in t for k in ("fed", "u.s.", "us ", "united states", "dollar")):
        return True
    # Badi escalation: jagah + hamla/tariff/sanction dono saath
    if (any(p in t for p in _ESCALATION_PLACES)
            and any(re.search(r"\b" + a + r"\b", t) for a in _ESCALATION_ACTS)):
        return True
    # Tariff escalation keval bade desh ke saath ("Trump" akele se nahi)
    if ("tariff" in t and any(k in t for k in
            ("china", "u.s.", "united states", "retaliat"))):
        return True
    return False


_STOPWORDS = set("the a an and or of to in on for as at by with from is are "
                 "was were be its it this that after before amid over".split())


def _title_tokens(title):
    words = re.findall(r"[a-z0-9]+", title.lower())
    return set(w for w in words if w not in _STOPWORDS and len(w) > 1)


_ACT_NORM = {"strikes": "strike", "attacks": "attack", "mines": "mine",
             "mining": "mine", "sanctions": "sanction", "tariffs": "tariff"}


def _story_signatures(title):
    """Ek hi kahani ke alag-alag source wale version pehchano: jagah+hamla
    (Iran+strike), Fed hawkish/dovish, dollar rally, gold girna/uthna.
    Wapas [(signature, cap), ...] - cap se zyada version nahi rahenge,
    sabse naye wale rahenge (list pehle date se sort hoti hai)."""
    t = title.lower()
    sigs = []
    places = [p for p in _ESCALATION_PLACES + ("cuba",) if p in t]
    acts = [_ACT_NORM.get(a, a) for a in _ESCALATION_ACTS
            if re.search(r"\b" + a + r"\b", t)]
    for p in places:
        for a in set(acts):
            sigs.append((("esc", p, a), 1))
    if ("fed" in t or "fomc" in t) and any(
            k in t for k in ("hawkish", "rate hike", "more hikes", "hikes")):
        sigs.append((("fed", "hawkish"), 3))
    if ("fed" in t or "fomc" in t) and any(
            k in t for k in ("dovish", "rate cut", "cuts")):
        sigs.append((("fed", "dovish"), 3))
    if any(k in t for k in ("dollar rally", "dollar rallies", "king dollar",
                            "bullish usd", "usd rally")):
        sigs.append((("usd", "rally"), 2))
    if any(k in t for k in ("gold falls", "gold drops", "gold slips",
                            "gold tests", "gold heads for")):
        sigs.append((("gold", "fall"), 2))
    if any(k in t for k in ("gold rises", "gold gains", "gold climbs",
                            "gold surges", "gold jumps")):
        sigs.append((("gold", "rise"), 2))
    return sigs


def _is_duplicate(tokens, kept_tokens):
    """Ek hi khabar alag source/alag shabdon mein dobara na aaye:
    shabd-set ka bada overlap (Jaccard >= 0.6 ya ek dusre mein >= 80%
    samaaya ho) duplicate mana jayega."""
    if not tokens:
        return True
    for other in kept_tokens:
        if not other:
            continue
        inter = len(tokens & other)
        if inter / len(tokens | other) >= 0.6:
            return True
        if inter >= 0.8 * min(len(tokens), len(other)) and inter >= 4:
            return True
    return False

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
                if passes_filter(it["title"]):
                    headlines.append(it)
    # biquote gold headlines
    try:
        data = json.loads(http_get(
            "https://biquote.io/api/news/market?symbol=XAUUSD&maxResults=20", timeout=9
        ).decode("utf-8", "replace"))
        raw = data if isinstance(data, list) else data.get("news") or data.get("items") or []
        for it in raw:
            title = it.get("title") or it.get("headline") or ""
            # biquote par bhi wahi filter - cyber-attack / stock noise nahi
            if title and passes_filter(title):
                headlines.append({"title": title, "link": it.get("url") or it.get("link") or "",
                                  "date": it.get("publishedAt") or it.get("date") or "",
                                  "source": it.get("source") or "biquote"})
        sources_ok += 1
    except Exception:
        pass
    # pehle date sort (nayi khabar pehle), phir dedupe - ek hi khabar
    # alag source se 4 baar nahi aayegi, sabse nayi wali rahegi
    for h in headlines:
        h["dt"] = parse_date(h["date"])
    headlines.sort(key=lambda h: h["dt"] or datetime.min.replace(tzinfo=UTC),
                   reverse=True)
    kept_tokens = []; uniq = []; sig_counts = {}
    for h in headlines:
        tokens = _title_tokens(h["title"])
        if _is_duplicate(tokens, kept_tokens):
            continue
        sigs = _story_signatures(h["title"])
        if any(sig_counts.get(sig, 0) >= cap for sig, cap in sigs):
            continue   # ek hi kahani ka ek aur version - duplicate
        h["_sigs"] = sigs
        h["impact"] = classify(h["title"])
        # stale (>72h) aur neutral-noise filter: neutral keval gold/Fed direct ho tabhi
        if h["dt"] and h["dt"] < datetime.now(UTC) - timedelta(hours=72):
            continue
        if h["impact"] == "Neutral" and not any(k in h["title"].lower() for k in
                ("gold", "xauusd", "bullion", "federal reserve", "fomc", "powell")):
            continue
        kept_tokens.append(tokens)
        for sig, _cap in h.pop("_sigs", []):
            sig_counts[sig] = sig_counts.get(sig, 0) + 1
        h["summary"] = news_summary(h["title"], h["impact"])
        uniq.append(h)
    uniq = uniq[:25]
    overall = overall_impact(uniq)
    calendar, calendar_note = build_calendar()
    return {"overall": overall, "sources_ok": sources_ok,
            "sources_total": len(RSS_FEEDS) + 1,
            "overall_summary": news_summary("gold", overall) if overall != "Neutral" else
                "Bullish aur bearish khabrein takra rahi hain — volatility dono taraf reh sakti hai, level par candle close ka wait karo.",
            "headlines": [{"title": h["title"], "link": h["link"], "source": h["source"],
                           "impact": h["impact"], "summary": h["summary"],
                           "time_ist": h["dt"].astimezone(IST).strftime("%d %b %H:%M IST") if h["dt"] else ""}
                          for h in uniq],
            "calendar": calendar,
            "calendar_note": calendar_note,
            "updated_ist": datetime.now(IST).strftime("%d %b %Y %H:%M:%S IST")}
