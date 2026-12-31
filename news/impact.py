# -*- coding: utf-8 -*-
# news/impact.py - Khabar ka gold impact (Strong Bullish se Strong Bearish) aur ek line ki Hinglish summary.
import re

# Dollar wale shabd sirf US dollar ke saath: "Canadian Dollar falls" jaisi
# headline USD weakness nahi hai, use Bullish ginna galat tha (30 Dec audit).
# Isliye dusri currency ke dollar wale hisse classify se pehle hata dete hain.
_OTHER_DOLLAR = re.compile(
    r"\b(canadian|australian|new zealand|nz|singapore|hong kong|taiwan)\s+dollar\b")

BULLISH_WORDS = ["rate cut", "dovish", "weak us dollar", "us dollar falls",
                 "us dollar slips", "us dollar weakens", "dollar index falls",
                 "dollar index slips", "dollar falls", "dollar slips",
                 "dollar weakens", "dollar drops", "dollar slides",
                 "dollar retreats", "dollar softens", "softer usd", "soft usd",
                 "usd falls", "usd slips", "usd weakens", "greenback falls",
                 "greenback slips", "gold rises", "gold gains", "gold climbs",
                 "gold surges", "gold supported", "gold jumps", "safe haven",
                 "safe-haven", "escalation", "missile", "invasion",
                 "airstrike", "air strike"]
BEARISH_WORDS = ["rate hike", "hike bets", "hawkish", "strong us dollar",
                 "us dollar rises", "us dollar gains", "us dollar extends rally",
                 "dollar index rises", "us dollar firm", "usd firm",
                 "boost usd", "boosts usd", "usd strong", "dollar rally",
                 "dollar rallies", "dollar rises", "dollar gains",
                 "dollar strengthens", "dollar surges", "dollar climbs",
                 "dollar jumps", "usd rally", "usd rallies", "usd rises",
                 "usd gains", "usd strengthens", "greenback rally",
                 "greenback rallies", "greenback rises", "king dollar",
                 "bullish usd", "bullish dollar", "gold falls", "gold drops",
                 "gold weakens", "gold slips", "gold depressed", "depressed near",
                 "yields rise", "yield rises", "elevated yields", "ceasefire", "peace deal"]

# Badi geopolitical escalation: jagah + hamle wala shabd dono saath hon tabhi
# Bullish - "attack"/"strike"/"war" akele se nahi (cyber-attack, labour
# strike jaisi khabar gold ke liye bullish nahi hai).
_ESCALATION_PLACES = ("iran", "hormuz", "israel", "ukraine", "russia",
                      "taiwan", "red sea", "gaza", "lebanon", "north korea",
                      "strait")
_ESCALATION_ACTS = ("strike", "strikes", "attack", "attacks", "missile",
                    "mines", "mining", "mine", "blockade", "invasion",
                    "invades", "bomb", "bombing", "nuclear", "escalation",
                    "retaliation", "retaliates", "war")


def _clean(title):
    return _OTHER_DOLLAR.sub("othercurrency", title.lower())


def classify(title):
    t = _clean(title)
    bull = sum(1 for w in BULLISH_WORDS if w in t)
    bear = sum(1 for w in BEARISH_WORDS if w in t)
    # Iran strikes / Hormuz mines jaisi escalation: jagah + hamla dono
    if (any(p in t for p in _ESCALATION_PLACES)
            and any(re.search(r"\b" + a + r"\b", t) for a in _ESCALATION_ACTS)):
        bull += 1
        if "hormuz" in t or "missile" in t or "invasion" in t:
            bull += 1   # Hormuz band / missile / invasion = badi escalation
    if bull - bear >= 2:
        return "Strong Bullish"
    if bear - bull >= 2:
        return "Strong Bearish"
    if bull > bear:
        return "Bullish"
    if bear > bull:
        return "Bearish"
    return "Neutral"

def news_summary(title, impact):
    """Ek line ki Hinglish summary — impact ke peeche ki wajah."""
    t = title.lower()
    if any(w in t for w in ("hormuz", "iran", "missile", "attack", "invasion", "escalation", "war")):
        return "Geopolitical tension se safe-haven demand badh sakti hai, gold ko support milega."
    if any(w in t for w in ("ceasefire", "peace deal", "truce")):
        return "Tension kam hone se safe-haven demand ghategi, gold par dabav pad sakta hai."
    if any(w in t for w in ("rate hike", "hawkish", "hike bets")):
        return "Fed hike ki ummeed se USD/yields uper ja sakte hain, gold ke liye bearish hai."
    if any(w in t for w in ("rate cut", "dovish")):
        return "Rate-cut ki ummeed se USD/yields par dabav aayega, gold ko support milega."
    if any(w in t for w in ("strong dollar", "dollar rises", "dollar gains", "dollar rally",
                            "dollar rallies", "king dollar", "bullish usd", "dxy", "dollar index")):
        return "Mazboot dollar gold par dabav daalta hai, upside limited reh sakti hai."
    if any(w in t for w in ("weak dollar", "dollar falls", "dollar slips", "dollar weakens", "softer usd", "soft usd")):
        return "Dollar soft hone se gold ko support milta hai."
    if any(w in t for w in ("inflation", "cpi", "pce")):
        return "Inflation data Fed ki rate soch badal sakta hai — garam data gold ke liye bearish, thanda bullish."
    if any(w in t for w in ("payroll", "nonfarm", "jobs", "unemployment")):
        return "Jobs data mazboot aaya to Fed hawkish rahega (gold bearish), kamzor aaya to gold ko support."
    if "gold" in t or "xauusd" in t or "bullion" in t:
        return {"Strong Bullish": "Gold mein tez kharidari ka mahaul hai, upside momentum mazboot hai.",
                "Bullish": "Gold ko halka support mil raha hai.",
                "Neutral": "Gold par abhi clear direction nahi hai, agli badi news ka wait hai.",
                "Bearish": "Gold par selling pressure hai, downside ka risk bana hai.",
                "Strong Bearish": "Gold par heavy selling pressure hai, girawat tez ho sakti hai."}[impact]
    return {"Strong Bullish": "Ye khabar gold ke liye mazboot bullish mahaul bana rahi hai.",
            "Bullish": "Isse gold ko halka support mil sakta hai.",
            "Neutral": "Gold par seedha asar limited hai.",
            "Bearish": "Isse gold par halka dabav pad sakta hai.",
            "Strong Bearish": "Ye khabar gold ke liye mazboot bearish mahaul bana rahi hai."}[impact]

def overall_impact(headlines):
    """Pehli 12 headlines ke impact se overall mahaul."""
    score_map = {"Strong Bullish": 2, "Bullish": 1, "Neutral": 0, "Bearish": -1, "Strong Bearish": -2}
    total = sum(score_map[h["impact"]] for h in headlines[:12])
    return ("Strong Bullish" if total >= 5 else "Bullish" if total >= 2 else
            "Strong Bearish" if total <= -5 else "Bearish" if total <= -2 else "Neutral")
