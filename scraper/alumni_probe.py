"""Probe 1: why was Debru's Monastir 2 semifinal left 'live'? Probe 2: does Tennis Explorer give ATP points?"""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from playwright.sync_api import sync_playwright
import te_data as te
import itf_scraper as itf
from bs4 import BeautifulSoup

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page(user_agent=itf.USER_AGENT, viewport={"width": 1280, "height": 900})
    print("===== 1. Monastir 2 Challenger result rows")
    try:
        soup = te._get(pg, "https://www.tennisexplorer.com/monastir-2-challenger/2026/atp-men/", "table.result")
        for tr in soup.select("table.result tr"):
            txt = tr.get_text(" ", strip=True)
            if re.search(r"Debru|Coppejans", txt):
                print("ROW:", txt)
                print("HTML:", str(tr)[:900])
                print("---")
    except Exception as e:
        print("FAIL", str(e)[:200])
    print("===== 2. player search row for Debru")
    try:
        pg.goto("https://www.tennisexplorer.com/list-players/?search-text-pl=Debru", timeout=45000, wait_until="domcontentloaded")
        pg.wait_for_selector("table.result", state="attached", timeout=15000)
        s = BeautifulSoup(pg.content(), "html.parser")
        for tb in s.select("table.result"):
            print("HEAD:", tb.select_one("thead").get_text(" ", strip=True) if tb.select_one("thead") else "")
            for tr in tb.select("tbody tr")[:3]:
                print("ROW:", str(tr)[:600])
    except Exception as e:
        print("FAIL", str(e)[:200])
    print("===== 3. player page text around ranking / points")
    try:
        s = te._get(pg, "https://www.tennisexplorer.com/player/debru-5353d/", "h3")
        text = s.get_text(" ", strip=True)
        for m in re.finditer(r".{80}(?:points|Points|ATP ranking|rank).{80}", text):
            print("TXT:", m.group(0))
    except Exception as e:
        print("FAIL", str(e)[:200])
    b.close()
