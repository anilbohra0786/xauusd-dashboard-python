#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
server.py - Sirf entry point: HTTP server start karna, routes aur static files.
Har cheez apne folder mein hai (core, indicators, supertrend, strategies,
smc, levels, volume_profile, sessions, market_view, macro, news, order_block, dashboard) -
konsa folder/file kis kaam ka hai, README.txt mein table hai.

XAUUSD Live Dashboard - localhost version (Anil ke liye)
Sirf Python 3 standard library use hoti hai - koi pip install nahi chahiye.
Chalane ke liye start.bat double-click karo, ya:  python server.py
Phir browser mein kholo:  http://localhost:8765
Band karne ke liye is window mein Ctrl+C dabao.
Port badalna ho to:  python server.py 9000   (ya PORT=9000 environment)
"""
import gzip
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from core.cache import cached_swr
from core.config import HERE, PORT
from dashboard.dashboard import build_dashboard
from news.headlines import build_news


# Browser request beech mein band kar de (Refresh dabane par purani request
# abort hoti hai, tab band karne par bhi) to ye errors aate hain. Ye koi
# galti nahi hai - client gaya, bas chup-chaap chhod do, traceback mat chhapo.
CLIENT_GONE = (BrokenPipeError, ConnectionAbortedError, ConnectionResetError)


class QuietHTTPServer(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        # Client ke jaane wale errors par traceback nahi; baaki asli
        # errors pehle ki tarah dikhenge.
        import sys
        exc = sys.exc_info()[1]
        if isinstance(exc, CLIENT_GONE):
            return
        super().handle_error(request, client_address)


# ---------------- HTTP server ----------------
# Page ka HTML index.html mein hai, design style.css mein, logic app.js mein.
# index.html har request par fresh padhte hain, taaki files replace karne par
# purana page kabhi serve na ho.

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=HERE, **kw)

    def log_message(self, fmt, *args):
        pass  # console saaf rakho

    def end_headers(self):
        # Har response par no-cache: browser purani style.css/app.js/index
        # kabhi cache se nahi uthayega (purana narrow view wapas nahi aayega).
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def send_json(self, obj, status=200):
        body = json.dumps(obj, separators=(",", ":")).encode("utf-8")
        # Gzip: dashboard JSON ~600KB hai, gzip se ~10 guna chhota -
        # browser ko parse karne mein bojh kam, page hang nahi hota.
        gz = "gzip" in (self.headers.get("Accept-Encoding") or "")
        if gz:
            body = gzip.compress(body, 6)
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            if gz:
                self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except CLIENT_GONE:
            pass  # browser ne request band kar di, kuch bhejne ko bacha nahi

    def do_GET(self):
        path = urlparse(self.path).path
        try:
            qs = urlparse(self.path).query
            if path == "/api/dashboard":
                self.send_json(cached_swr("dashboard", 5, build_dashboard, force=("force=1" in qs)))
            elif path == "/api/news":
                self.send_json(cached_swr("news", 55, build_news, force=("force=1" in qs)))
            elif path == "/api/health":
                self.send_json({"ok": True})
            elif path in ("/", "/index.html"):
                with open(os.path.join(HERE, "index.html"), encoding="utf-8") as f:
                    body = f.read().encode("utf-8")
                try:
                    self.send_response(200)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                except CLIENT_GONE:
                    pass
            else:
                super().do_GET()
        except CLIENT_GONE:
            pass  # connection hi band hai, error bhejne ki koshish bhi mat karo
        except Exception as e:
            self.send_json({"error": f"live data nahi mil raha: {e}"}, status=502)

def main():
    def _preload():
        # Pehle keval dashboard (page ka data), phir news background mein.
        # Dono ek saath chalane se pehla load bhaari ho jata tha aur
        # browser "page isn't responding" dikha deta tha (31 Dec 2026).
        try:
            cached_swr("dashboard", 5, build_dashboard)
        except Exception:
            pass
        try:
            cached_swr("news", 55, build_news)
        except Exception:
            pass
    threading.Thread(target=_preload, daemon=True).start()
    server = QuietHTTPServer(("127.0.0.1", PORT), Handler)
    print("=" * 56)
    print("  XAUUSD Live Dashboard chal gaya hai!")
    print(f"  Browser mein kholo:  http://localhost:{PORT}")
    print("  Band karne ke liye yahan Ctrl+C dabao.")
    print("=" * 56)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nDashboard band ho gaya. Phir milenge!")

if __name__ == "__main__":
    main()
